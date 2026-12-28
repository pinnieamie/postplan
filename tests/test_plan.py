"""Local contract tests for the HTTP API, using isolated throwaway storage."""
import base64
import json
import os
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from app import handler
from local import LocalStore, Preview, ThreadingHTTPServer


SAMPLE = {"id":"x", "text":"New post", "at":"2026-12-24T03:30:00.000Z",
          "image":"", "art":"hills", "status":"Draft", "channel":"Instagram"}


def request(method="GET", who="one", rev=0, posts=None, url="/api/plan"):
    return {"requestContext":{"http":{"method":method},
            "authorizer":{"jwt":{"claims":{"sub":who, "token_use":"access"}}}},
            "rawPath":url,"headers":{"Content-Type":"application/json","X-Postplan":"1"},
            "body":json.dumps({"owner":who,"rev":rev,"posts":[SAMPLE] if posts is None else posts})}


class FakeTable:
    class Condition(Exception):
        pass

    def __init__(self):
        self.rows = {}
        self.meta = SimpleNamespace(client=SimpleNamespace(
            exceptions=SimpleNamespace(ConditionalCheckFailedException=self.Condition)))

    def get_item(self, Key, ConsistentRead):
        assert ConsistentRead is True
        return {"Item": self.rows.get(Key["owner"])}

    def put_item(self, Item, ConditionExpression, ExpressionAttributeNames, ExpressionAttributeValues=None):
        owner = Item["owner"]
        if ConditionExpression == "attribute_not_exists(#pk)":
            assert ExpressionAttributeNames["#pk"] == "owner"
            valid = owner not in self.rows
        else:
            assert ConditionExpression == "#v = :v" and ExpressionAttributeNames["#v"] == "revision"
            valid = self.rows.get(owner,{}).get("revision") == ExpressionAttributeValues[":v"]
        if not valid:
            raise self.Condition()
        self.rows[owner] = Item


class Plan(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.store = LocalStore(Path(self.temp.name)/"db.sqlite")

    def call(self, event):
        return handler.handle(event,self.store,{"kind":"local"})

    def test_anonymous_and_id_token(self):
        event=request()
        event["requestContext"].pop("authorizer")
        self.assertEqual(self.call(event)["statusCode"],401)
        event=request()
        event["requestContext"]["authorizer"]["jwt"]["claims"]["token_use"]="id"
        self.assertEqual(self.call(event)["statusCode"],401)

    def test_roundtrip_and_separate_users(self):
        self.assertEqual(self.call(request("PUT"))["statusCode"],200)
        self.assertEqual(json.loads(self.call(request())["body"])["posts"],[SAMPLE])
        self.assertEqual(json.loads(self.call(request(who="two"))["body"])["posts"],[])
        self.assertEqual(self.call(request("PUT",rev=1,posts=[]))["statusCode"],200)
        self.assertEqual(self.store.read("one"),(2,[]))

    def test_owner_mismatch_rejected(self):
        event=request("PUT")
        event["body"]=request("PUT",who="another")["body"]
        self.assertEqual(self.call(event)["statusCode"],400)

    def test_reject_duplicates_and_overflow(self):
        for items in [[SAMPLE, SAMPLE], [SAMPLE]*101, [dict(SAMPLE,text=" ")],
                      [dict(SAMPLE,channel="invalid")], [dict(SAMPLE,at="2025-02-30T06:30:00.000Z")],
                      [dict(SAMPLE,image="javascript:")], [dict(SAMPLE,text="x"*2201)]]:
            self.assertEqual(self.call(request("PUT",posts=items))["statusCode"],400)
        self.assertEqual(self.call(request("PUT",posts=[dict(SAMPLE,text="x"*260000)]))["statusCode"],413)

    def test_stale_write(self):
        self.assertEqual(self.call(request("PUT"))["statusCode"],200)
        self.assertEqual(self.call(request("PUT",posts=[]))["statusCode"],409)
        self.assertEqual(self.store.read("one"),(1,[SAMPLE]))

    def test_simultaneous_updates(self):
        self.store.write("one",0,[])
        with ThreadPoolExecutor(2) as pool:
            results=list(pool.map(lambda name:self.store.write("one",1,[dict(SAMPLE,text=name)]),["A","B"]))
        self.assertEqual(sorted(results),[False,True])
        self.assertEqual(self.store.read("one")[0],2)

    def test_b64_and_unicode(self):
        row=dict(SAMPLE,text="สวัสดี Bangkok")
        event=request("PUT",posts=[row])
        event.update(isBase64Encoded=True,body=base64.b64encode(event["body"].encode()).decode())
        self.assertEqual(self.call(event)["statusCode"],200)
        self.assertEqual(self.store.read('one')[1],[row])

    def test_lambda_with_mock_table(self):
        with patch.object(handler,"_store",handler.DynamoStore(FakeTable())),patch.dict(
                os.environ,CLIENT_ID="test",LOGIN_URL="https://example.invalid"):
            def ask(*args,**kwargs):return handler.lambda_handler(request(*args,**kwargs),None)
            self.assertIn('"kind":"aws"',ask(url="/")["body"])
            self.assertEqual(ask('PUT')["statusCode"],200)
            self.assertEqual(ask('PUT')["statusCode"],409)
            self.assertEqual(ask('PUT',rev=1)["statusCode"],200)
            self.assertEqual(ask('PUT',rev=1)["statusCode"],409)
            self.assertEqual(json.loads(ask()["body"])["posts"],[SAMPLE])
            self.assertEqual(json.loads(ask(who="two")["body"])["posts"],[])

    def test_method_and_input(self):
        self.assertEqual(self.call(request('DELETE'))['statusCode'],404)
        self.assertEqual(self.call(dict(request('PUT'),headers={}))['statusCode'],415)
        self.assertEqual(self.call(dict(request('PUT'),body="["))['statusCode'],400)
        self.assertEqual(self.call(request('PUT',rev=False))['statusCode'],400)

    def test_local_http(self):
        with ThreadingHTTPServer(("127.0.0.1",0),Preview) as server:
            server.plans=self.store
            t=threading.Thread(target=server.serve_forever,daemon=True)
            t.start()
            try:
                def send(method,path,**kw):
                    client=HTTPConnection("127.0.0.1",server.server_port,timeout=4)
                    client.request(method,path,**kw)
                    response=client.getresponse()
                    data=response.read()
                    client.close()
                    return response.status,data
                self.assertIn(b'"kind":"local"',send("GET","/")[1])
                e=request("PUT",who="local-demo")
                self.assertEqual(send("PUT","/api/plan",headers=e["headers"],body=e["body"])[0],200)
                self.assertEqual(json.loads(send("GET","/api/plan")[1])["rev"],1)
                self.assertEqual(send("GET","/api/plan",headers={"Origin":"https://example.org"})[0],403)
            finally:
                server.shutdown()
                t.join()

