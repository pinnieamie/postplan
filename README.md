# Postplan

An offline-first social media planner for small businesses. Postplan imports drafts from an earlier browser app, flags duplicates and checks for conflicting edits when users sync.

**Working prototype.** The browser app supports offline editing. A local Python API and SQLite database handle manual sync.

**AWS deployment · January 2027.** I deployed Postplan with AWS SAM and CloudFormation in the Mumbai Region. I verified that a new user could sign in with Amazon Cognito, change the temporary password and open the planner. [Explore the architecture and design decisions](docs/aws-architecture.md) or [view the AWS SAM template](template.yaml).

## Try the migration

Open [app/index.html](app/index.html) in a browser after downloading the repository. No account or API key is required.

1. Choose **Files → Try a sample migration** and preview the two sample posts.
2. Select **Import posts** and run the same preview again on the same day.
3. The second preview should show **0 new posts, 2 duplicates skipped**. The import button stays disabled.

When a backup differs only in a post’s status or built-in cover, Postplan keeps both versions so you can choose which to keep. Older exports omit those fields, so importing them again leaves your edits in place.

For manual sync, run `python3 local.py` from the project folder with Python 3.11 or later. Visit [localhost](http://127.0.0.1:8770/) if the page does not open. Use **Sync changes → Sync now**. Press Control+C in the terminal to stop the server.

The local server uses a single demo account. The browser-only file and the local server have separate storage. Export a JSON backup under **Files** to move drafts between them. Publishing to social networks is manual.

## Why I revisited this project

A classmate and I built the original scheduler as a university capstone. The first version kept drafts in one browser. I extended the planner so people could import existing drafts, skip duplicates and continue editing offline.

The design keeps a local copy for quick edits and gives the server a way to reject outdated changes. If two devices start with revision 7, the first successful write creates revision 8. The other device must reconcile its edits before syncing again.

## AWS architecture

[![Postplan architecture showing offline editing, Cognito sign-in, API Gateway, Lambda, DynamoDB and CloudWatch](docs/postplan-aws.svg)](docs/aws-architecture.md)

Amazon Cognito signs users in. API Gateway checks each sync request before passing it to a Python function on AWS Lambda. The function uses the verified user ID to select a plan in DynamoDB and checks its revision before saving. CloudWatch collects logs and tracks function errors.

| Decision | Reason | Trade-off |
| --- | --- | --- |
| Manual sync | Users can edit when offline and choose when to upload. | Changes stay local until the next sync. |
| One revision per planner | A conditional write prevents a stale copy from overwriting the latest plan. | Two edits to separate posts can still conflict. |
| Account ID from verified claims | The backend checks the owner before accepting a write. | Live data isolation and IAM permissions still need testing. |

## Test locally

Run the following in the repository root. The checks use Python 3.12 and Node.js 24, with no third-party packages required for local testing.

```sh
python3 -m unittest discover -s tests
TZ=Asia/Bangkok node --test tests/model.test.js
```

- [Python tests](tests/test_plan.py) exercise account isolation, simultaneous writes and the local HTTP service. The DynamoDB adapter uses a test double.
- [JavaScript tests](tests/model.test.js) cover Thai and English text, repeated imports, invalid input and date boundaries.

Edit the files in [web](web) and run `python3 build.py` to rebuild the standalone page. See [the API implementation](app/handler.py) and [AWS lab notes](docs/aws-lab.md) for details.
