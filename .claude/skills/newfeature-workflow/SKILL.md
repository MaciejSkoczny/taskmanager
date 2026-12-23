---
name: newfeature-workflow
description: Use when creating a new feature or changing behaviour in this task manager. Spec-first workflow - git worktree, Gherkin user story, technical spec, user review, build, run, e2e tests.
---

# New feature workflow

Follow these steps in order. Do not skip ahead, and stop at step 5 until the user approves.

## 1. Create a worktree
- Start from an up-to-date `main`.
- From the repository root: `git worktree add .claude/worktrees/<feature-name> -b feature/<feature-name> main` (kebab-case, short).
- `cd` into the worktree and do all later steps there: read, edit, run, test and commit. Use paths inside the worktree, not the main checkout.
- Do not switch branches in the main checkout (no `git checkout` / `git switch`), and never work directly on `main`.
- Run `npm install` in the new worktree.
- If the worktree or branch already exists (see `git worktree list`), continue in it instead of creating another.

## 2. Review existing user stories
- Read every `.feature` file under `specs/` (currently `specs/start/taskadmin.feature`).
- Also read the matching `spec.md` files and `AGENTS.md` so the change fits the existing design.

## 3. Modify an existing user story or write a new one
- **Existing behaviour changes** (new field, new rule, changed flow): modify the relevant `.feature` file. Update the Feature intro line, affected scenarios and tables, and add new scenarios.
- **Entirely new feature**: create `specs/<feature-name>/<feature-name>.feature`.
- Write Gherkin: `Feature`, `Scenario`, `Given/When/Then`. Cover the happy path, validation failures and cancel/negative paths.
- Avoid nested double quotes inside step text; the step parser can't handle them.
- Save the file with the `.feature` extension in `specs/`.

## 4. Generate the technical specification
- From the user story, write or update `specs/<feature-name>/spec.md`.
- For a change to an existing feature, update the existing `spec.md` of that feature (e.g. `specs/start/spec.md`) and keep its section structure: scope, data model, modules, UI, scenario mapping, non-functional.
- Include a scenario-mapping table linking every Gherkin scenario to its implementation.

## 5. Ask the user to review
- Summarize the `.feature` and `spec.md` changes and list any design decisions or assumptions.
- **Stop and ask the user to approve or adjust before continuing.** Do not build until they confirm.

## 6. Build
- Implement per the approved spec, following `AGENTS.md`: vanilla HTML/CSS/JS, no dependencies, `createElement`/`textContent` (never `innerHTML` with user data), accessible labelled controls.
- Keep changes small and focused.
- Update `AGENTS.md` (Status, Layout, Data model, Technical rules) if the change affects them.

## 7. Run
- Run the app (`python3 -m http.server 8000`, or open `index.html`) and check the change works.
- Report honestly what was and wasn't verified by hand.

## 8. Create tests from the user story
- Add or update step definitions in `tests/e2e/steps.js` so each Gherkin scenario is executable.
- Use `npm run test:e2e` (`bddgen` + Playwright). All scenarios must pass, old and new.
- Other sessions may be testing in other worktrees. Use your own free port (`E2E_PORT=<port>`, default 4173) and your own database (`DATABASE_URL`). Playwright reuses a server already on the port and would test another checkout's code, so check it is free first. Do not stop other sessions' servers.
- Prefer deterministic tests (e.g. `page.clock.setFixedTime` for dates, exact label matching).
- If a test fails, find out whether the test or the app is wrong and fix the cause.

## Finish
- Commit only when the user asks, in three commits: Gherkin, spec, then implementation with tests. End messages with the Co-Authored-By trailer from the session's attribution rules.
- Merge to `main` (from the main checkout) and push only when asked. Pushing to `main` runs CI and deploys to GitHub Pages if the tests pass.
- After the merge, ask before running `git worktree remove .claude/worktrees/<feature-name>`. It also deletes ignored files there (such as `.env`), so check for any worth keeping.
