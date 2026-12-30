# Postplan on AWS

**Proposed architecture · Local prototype · No live AWS deployment**

Postplan helps small businesses plan social posts. The original capstone stored drafts in a single browser. The extension keeps offline editing and adds manual sync, so a user can move between devices without silently overwriting recent work. Users still publish posts manually.

## How a draft moves through the system

![Proposed AWS architecture for offline draft editing and authenticated sync](postplan-aws.svg)

The proposed AWS SAM template in [template.yaml](../template.yaml) defines one HTTP API and one Python function. Keeping them together simplifies this prototype. It also means loading the interface depends on the same function that handles sync.

1. **Open the planner.** The public `GET /` route serves the app through Lambda. Once loaded, the planner can keep edits in browser storage. Users can preview an import and skip duplicate drafts.
2. **Sign in to sync.** Invited users sign in through Cognito. API Gateway validates the token and requires the `openid` scope for `GET /api/plan` and `PUT /api/plan`. Lambda checks the token type and takes the owner ID from the verified `sub` claim.
3. **Read and save.** DynamoDB stores one plan per owner. The first write requires an unused owner key. Each later write succeeds only if the stored revision matches the version the device edited.
4. **Monitor failures.** CloudWatch retains function logs for seven days. The alarm watches for at least one Lambda execution error within five minutes. A handled HTTP 409 needs separate monitoring if conflict rates become important.

## What happens if two devices save at once?

Both devices open revision 7. The laptop saves first, creating revision 8. The phone sends revision 7. DynamoDB rejects the stale write and the API returns **HTTP 409 Conflict**. The user should preserve the phone edits, retrieve the latest plan and reconcile the changes before retrying.

A single revision keeps the write atomic, but edits to unrelated posts can conflict. If that becomes frequent, give each post its own revision and define how to merge deletions and edits.

## Security and verification

The Lambda role can read and write items in the planner table and write to the application log group. The function enforces separation between users because the role can access the whole table. The proposed table uses KMS encryption. Browser storage remains on the device, so shared devices need a clear local data removal policy.

The [Python tests](../tests/test_plan.py) cover account isolation and stale writes. The [JavaScript tests](../tests/model.test.js) cover import validation and duplicate detection. Cognito sign-in, IAM permissions, live DynamoDB writes and the CloudWatch alarm still need verification in AWS.

Run the checks from the Postplan repository root with `python3 -m unittest discover -s tests` and `node --test tests/model.test.js`. The local demo uses SQLite and a demo account. The tests simulate cloud dependencies. No AWS credentials are needed for these checks.

[Back to Postplan](../README.md) · [AWS lab notes](aws-lab.md)
