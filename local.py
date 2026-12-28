"""Single-user preview on the loopback interface. No AWS credentials or external libraries."""
import json
import sqlite3
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from app.handler import handle, encode, MAX_BYTES


class LocalStore:
    def __init__(self, path):
        self.path = path
        with sqlite3.connect(path) as db:
            db.execute("CREATE TABLE IF NOT EXISTS plans(owner TEXT PRIMARY KEY, rev INTEGER, posts TEXT)")

    def read(self, owner):
        with sqlite3.connect(self.path) as db:
            row = db.execute("SELECT rev, posts FROM plans WHERE owner=?", (owner,)).fetchone()
            return (row[0], json.loads(row[1])) if row else (0, [])

    def write(self, owner, rev, posts):
        with sqlite3.connect(self.path) as db:
            if rev == 0:
                sql = "INSERT OR IGNORE INTO plans VALUES (?,1,?)"
                return db.execute(sql, (owner, encode(posts))).rowcount == 1
            sql = "UPDATE plans SET rev=rev+1, posts=? WHERE owner=? AND rev=?"
            return db.execute(sql, (encode(posts), owner, rev)).rowcount == 1


class Preview(BaseHTTPRequestHandler):
    def serve(self):
        address = '127.0.0.1:'+str(self.server.server_port)
        if self.headers.get('Host') != address or self.headers.get('Origin', 'http://'+address) != 'http://'+address:
            return self.send_error(403)
        size = self.headers.get('Content-Length','0')
        if not size.isdecimal() or len(size)>7 or int(size)>MAX_BYTES:
            return self.send_error(413)
        event = {"rawPath": urlsplit(self.path).path, "headers": dict(self.headers),
                 "body": self.rfile.read(int(size)).decode("utf-8", errors="replace"),
                 "requestContext": {"http":{"method":self.command},
                     "authorizer":{"jwt":{"claims":{"sub":"local-demo","token_use":"access"}}}}}
        r = handle(event, self.server.plans, {"kind":"local"})
        body = r["body"].encode()
        self.send_response(r["statusCode"])
        for key, value in r["headers"].items():
            self.send_header(key, value)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    do_GET = do_PUT = serve


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", 8770), Preview)
    server.plans = LocalStore(Path(__file__).with_name("demo.sqlite"))
    url = 'http://127.0.0.1:8770/'
    print("Single-user demo at", url, "– press Ctrl+C to stop.")
    webbrowser.open(url)
    server.serve_forever()
