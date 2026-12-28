# Optional AWS lab

Deployment can incur charges. Use an authorized sandbox, set a budget alert and review the template and proposed changes first. A budget alert does not cap charges. With AWS SAM CLI and Python 3.13 installed and the sandbox profile selected, run the following.

    sam validate --lint
    sam build
    sam deploy --guided

Use a unique lowercase LoginPrefix, record your stack name and region, and review IAM changes. Invite a test user through the Cognito pool identified by PoolId. Visit PlannerURL and test sign-in, saving and loading in two browsers. Check a separate user cannot see the first user's posts. Check logs for failures. The error alarm has no notification destination configured.

Export any data you want to keep before cleanup. Run `sam delete --stack-name STACK_NAME --region REGION` with your recorded values. Deleting the stack removes its table. Check for remaining log groups, build artifacts and costs.
