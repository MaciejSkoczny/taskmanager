---
name: bugfix-workflow
description: Use when fixing a bug or unexpected behaviour in this task manager. Test-first workflow - understand, check specs, reproduce with a failing test, find the root cause, user review, minimal fix, full test run.
---

# Bugfix workflow

Follow these steps in order. Do not skip ahead, and stop at step 5 until the user approves.

## 1. Understand the bug
- Get the expected behaviour, the actual behaviour and the steps to reproduce. Ask for whatever is missing.
- If on `main`/`master`, create a branch: `git checkout -b fix/<bug-name>` (kebab-case, short). Otherwise stay on the current branch.

## 2. Check the specs
- Read the related `.feature` files under `specs/` and the matching `specs/<feature-name>/spec.md`, plus `AGENTS.md`.
- Decide which applies: the code deviates from the spec, the spec is wrong, or the spec does not cover the case.
- If the spec is wrong or silent and the intended behaviour is unclear, ask the user.

## 3. Reproduce with a failing test
- Write a test that captures the bug: a scenario in the related `.feature` file, with any new steps in `tests/e2e/steps.js`.
- Run `npm run test:e2e` and confirm the new test fails for the reason the user described, not because of a mistake in the test.
- Prefer deterministic tests (e.g. `page.clock.setFixedTime` for dates, exact label matching).
- If the bug cannot be reproduced, **stop and ask the user for more details** before continuing.

## 4. Find the root cause
- Trace the failure to its cause, not just the symptom.
- Explain the cause and the proposed fix in a few lines.

## 5. Ask the user to review
- **Stop and wait for approval or adjustments.** Do not change the app code until the user confirms.

## 6. Apply the fix
- Make the smallest change that fixes the root cause. No unrelated refactoring.
- Follow the technical rules in `AGENTS.md`.

## 7. Run the tests
- Run the new test and the full suite: `npm run test:e2e`.
- All scenarios must pass. If one fails, find out whether the test or the app is wrong and fix the cause.

## 8. Update the specs
- If the bug revealed a gap or error in the spec, update the `.feature` file and `spec.md` in `specs/`, including the scenario-mapping table.
- Update `AGENTS.md` if the fix changes anything it describes.

## 9. Summarize
- Report the root cause, the fix applied and the tests added. Say what was not verified.

## Finish
- Commit only when the user asks. End messages with the Co-Authored-By trailer from the session's attribution rules.
- Merge to `main` and push only when asked. Pushing to `main` runs CI and deploys to GitHub Pages if the tests pass.
