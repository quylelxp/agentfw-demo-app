# agentfw-demo-app

Target app for the agent framework PoC ([quylelxp/agentfw-poc](https://github.com/quylelxp/agentfw-poc)).

Open an issue with a product requirement and add the label **`agentfw:feature`**. The platform runs the `feature`
pipeline from the agent registry ([quylelxp/agentfw-agents](https://github.com/quylelxp/agentfw-agents)); each step is
done by whichever registered agent fits the task best, and the issue shows who and why:

1. **design**: an architect agent writes the technical design (LeapXpert `aic:td-write`) and opens a `TD:` PR.
2. **td-review**: an independent TD reviewer reviews it; changes go back to the architect.
3. **td-approval**: you. Comment on the TD PR to ask for changes, **merge it (or comment `/approve`)** to continue.
4. **implement**: a backend agent, then a frontend agent, implement their work packages on one PR.
5. **code-review**: the LeapXpert reviewer skill. Its approval is the commit status `agentfw/review`; findings go back
   to the agent that owns the files (at most 2 rounds, then a human).
6. **qa**: test cases from the TD (LeapXpert `aic:qa-tc-gen`), automated and run; failures go back to the implementers.
7. **security**: a pentest, when the change is risky and a security agent is registered.
8. The platform merges the approved commit and a **deployer** ships it to the demo environment, smoke-tests it and
   rolls back on failure. A successful deploy closes the issue.

`main` only accepts pull requests whose head has a passing `agentfw/review` check. The repo admin can bypass this when
merging a PR; nobody can push to `main` directly.

The app has two areas: the backend (`server.js`, `src/api/`) and a static frontend (`web/`); see `CLAUDE.md`.

```sh
npm test
PORT=8080 npm start
```
