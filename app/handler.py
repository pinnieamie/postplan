"""HTTP API v2 adapter. Only the page is public. The planner needs a verified JWT."""
import base64
import json
import os
import re
from datetime import datetime
from pathlib import Path

MAX_BYTES = 245760
SHAPE = {"id", "text", "at", "channel", "status", "art", "image"}


def validate(raw, owner):
    if len(raw) > MAX_BYTES:
        raise OverflowError
    body = json.loads(raw)
    if not isinstance(body, dict) or set(body) != {"owner", "rev", "posts"} or body["owner"] != owner:
        raise ValueError
    posts, rev = body["posts"], body["rev"]
    if type(rev) is not int or not (0 <= rev < 2**53 - 1):
        raise ValueError
    if not isinstance(posts, list) or len(posts) > 100:
        raise ValueError
    ids = set()
    for p in posts:
        if not isinstance(p, dict) or set(p) != SHAPE or not all(isinstance(v, str) for v in p.values()):
            raise ValueError
        if not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", p["id"]) or p["id"] in ids:
            raise ValueError
        ids.add(p["id"])
        if not p["text"].strip() or len(p["text"].encode('utf-16-le')) > 4400:
            raise ValueError
        if not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z", p["at"]):
            raise ValueError
        datetime.fromisoformat(p["at"])
        if p["status"] not in {"Scheduled", "Draft", "Done"}:
            raise ValueError
        if p["channel"] not in {"Instagram", "LinkedIn", "Facebook", "Other"}:
            raise ValueError
        if p["art"] not in {"coast", "citrus", "studio", "hills", "none"}:
            raise ValueError
        if p["image"]:
            if len(p["image"]) > 100000 or not re.fullmatch(
                r'data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}', p["image"]
            ):
                raise ValueError
            base64.b64decode(p["image"].split(",")[1], validate=True)
    return rev, posts


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


class DynamoStore:
    """Keep one bounded plan per user. A conditional write is the concurrency boundary."""
    def __init__(self, table):
        self.table = table

    def read(self, owner):
        row = self.table.get_item(Key={"owner": owner}, ConsistentRead=True).get("Item")
        if row:
            return int(row["revision"]), json.loads(row["posts"])
        return 0, []

    def write(self, owner, rev, posts):
        options = {"ConditionExpression": "attribute_not_exists(#pk)",
                   "ExpressionAttributeNames": {"#pk": "owner"}}
        if rev:
            options = {"ConditionExpression": "#v = :v",
                       "ExpressionAttributeNames": {"#v": "revision"},
                       "ExpressionAttributeValues": {":v": rev}}
        try:
            self.table.put_item(Item={"owner": owner, "revision": rev+1, "posts": encode(posts)}, **options)
            return True
        except self.table.meta.client.exceptions.ConditionalCheckFailedException:
            return False


def response(status, value, html=False):
    return {"statusCode": status,
            "headers": {"Content-Type": ("text/html" if html else "application/json")+"; charset=utf-8",
                        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
                        "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY"},
            "body": value if html else encode(value)}


def page(config):
    source = Path(__file__).with_name("index.html").read_text(encoding="utf-8")
    assert '/*MODE*/{"kind":"device"}' in source
    return source.replace('/*MODE*/{"kind":"device"}', encode(config).replace("<", "\\u003c"), 1)


def handle(event, storage, config):
    context = event.get("requestContext", {})
    method = context.get("http", {}).get("method")
    path = event.get("rawPath")
    if method == "GET" and path == "/":
        return response(200, page(config), html=True)
    if path != "/api/plan" or method not in ("GET", "PUT"):
        return response(404, {"error": "No matching route"})
    # API Gateway validates the access token. Do not accept user IDs from headers or query strings.
    claims = context.get("authorizer", {}).get("jwt", {}).get("claims", {})
    owner = claims.get("sub")
    if not owner or claims.get("token_use") != "access":
        return response(401, {"error": "Sign in"})
    if method == "GET":
        rev, posts = storage.read(owner)
        return response(200, {"owner": owner, "rev": rev, "posts": posts})
    headers = {k.lower(): v for k, v in event.get("headers", {}).items()}
    if headers.get("x-postplan") != "1" or headers.get("content-type", "").split(";")[0] != "application/json":
        return response(415, {"error": "Expected JSON and X-Postplan header"})
    try:
        raw = (event.get("body") or "").encode("utf-8")
        if event.get("isBase64Encoded"):
            raw = base64.b64decode(raw, validate=True)
        rev, posts = validate(raw, owner)
    except OverflowError:
        return response(413, {"error": "Plan too large"})
    except (ValueError, RecursionError):
        return response(400, {"error": "Invalid plan"})
    if not storage.write(owner, rev, posts):
        return response(409, {"error": "Newer version exists"})
    return response(200, {"rev": rev+1})


_store = None


def lambda_handler(event, context):
    global _store
    if _store is None:
        import boto3
        _store = DynamoStore(boto3.resource("dynamodb").Table(os.environ["TABLE"]))
    config = {"kind": "aws", "client": os.environ["CLIENT_ID"], "login": os.environ["LOGIN_URL"]}
    return handle(event, _store, config)
