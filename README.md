# Postplan

An offline-first social media planner for small businesses. Postplan imports drafts from an earlier browser app, flags duplicates and checks for conflicting edits when users sync.

**Project status** — The local prototype runs with Python, JavaScript and SQLite. The [AWS SAM template](template.yaml) describes a proposed deployment. Live AWS services have not been tested.

## Try the migration

Open [app/index.html](app/index.html) in a browser after downloading the repository. No account or API key is required.

1. Choose **Files → Try a sample migration** and preview the two sample posts.
2. Select **Import posts** and run the same preview again on the same day.
3. The second preview should show **0 new posts, 2 duplicates skipped**. The import button stays disabled.

When a backup differs only in a post’s status or built-in cover, Postplan keeps both versions so you can choose which to keep. Older exports omit those fields, so importing them again leaves your edits in place.

For manual sync, run `python3 local.py` from the project folder with Python 3.11 or later. Visit [localhost](http://127.0.0.1:8770/) if the page does not open. Use **Sync changes → Sync now**. Press Control+C in the terminal to stop the server.

The local server uses a single demo account. The browser-only file and the local server have separate storage. Export a JSON backup under **Files** to move drafts between them. Publishing to social networks is manual.

## Why I revisited this project

A classmate and I built the original scheduler as a university capstone. The first version kept drafts in one browser. I chose to extend that idea with an AI-assisted prototype focused on migration and offline editing.

The design keeps a local copy for quick edits and gives the server a way to reject outdated changes. If two devices start with revision 7, the first successful write creates revision 8. The other device must reconcile its edits before syncing again.

## Proposed AWS architecture

```mermaid
flowchart TD
    UI[Browser planner] <-->|Save drafts| Local[Browser storage]
    UI <-->|Sign in| ID[Amazon Cognito]
    UI -->|Sync with access token| API[API Gateway]
    API -->|Verified identity| Fn[Python on AWS Lambda]
    Fn -->|Conditional write| DB[(DynamoDB)]
    Fn -->|Logs and errors| Logs[CloudWatch]
```

| Decision | Reason | Trade-off |
| --- | --- | --- |
| Manual sync | Users can edit when offline and choose when to upload. | Changes stay local until the next sync. |
| One revision per planner | A conditional write prevents a stale copy from overwriting the latest plan. | Two edits to separate posts can still conflict. |
| Account ID from verified claims | The backend checks the owner before accepting a write. | Live sign-in and AWS permissions still need integration testing. |

## Test locally

Run the following in the repository root. The checks use Python 3.12 and Node.js 24, with no third-party packages required for local testing.

```sh
python3 -m unittest discover -s tests
TZ=Asia/Bangkok node --test tests/model.test.js
```

- [Python tests](tests/test_plan.py) exercise account isolation, simultaneous writes and the local HTTP service. The DynamoDB adapter uses a test double.
- [JavaScript tests](tests/model.test.js) cover Thai and English text, repeated imports, invalid input and date boundaries.

Edit the files in [web](web) and run `python3 build.py` to rebuild the standalone page. See [the API implementation](app/handler.py) and [AWS lab notes](docs/aws-lab.md) for details.
