# agentfw-demo-app

Target app for the agent framework PoC ([quylelxp/agentfw-poc](https://github.com/quylelxp/agentfw-poc)).

Open an issue with a product requirement and add the label **`agentfw:feature`**. The platform then runs the
feature workflow:

1. **architect** writes a technical design and opens a `TD:` pull request. Review it: comment to ask for
   changes, **merge it (or comment `/approve`)** to continue.
2. **implementer** opens the implementation PR.
3. **reviewer** reviews it (LeapXpert reviewer skill). Its approval is the commit status `agentfw/review`; changes
   requested go back to the implementer (at most 2 rounds, then a human).
4. **tester** verifies it against the design; failures go back to the implementer (at most 2 rounds, then a human).
   If the tester pushes tests, the reviewer reviews again.
5. The platform merges the approved commit and the **deployer** ships it to the demo environment, smoke-tests it,
   and rolls back on failure. A successful deploy closes the issue.

Progress is reported as comments on the issue. `main` only accepts pull requests whose head has a passing
`agentfw/review` check (the reviewer agent's approval), for agents and humans alike. Demo environment: http://172.16.19.15:8090 (office network).

```sh
npm test
PORT=8080 npm start
```
