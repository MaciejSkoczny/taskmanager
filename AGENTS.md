# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project

- **Name:** taskmanager
- **Description:** A simple Task Management CRUD application. Users can create, view
  and delete tasks (no update/edit functionality in the initial scope).
- **Task data:** each task has a `title`, `start date`, `description` and `status`
  (example statuses: "To Do", "In Progress"; final set not decided).
- **Specs:** behaviour is specified in Gherkin under `specs/`. The initial spec is
  `specs/start/taskadmin.feature` (create, view list, view details, delete).
- **Status:** Specification stage, no code yet. Stack, build and test commands are not
  decided. Update this file once they are.

## Repository

- Default branch: `main`
- Owner: Maciej Skoczny <maciej.skoczny@gmail.com>
- Git identity is configured globally; do not override it per repo.
- No remote is configured yet.

## Conventions

- Commit only when asked. Do not commit secrets (`.env`, credentials files).
- Keep changes small and focused; do not add dependencies or tooling without a reason.
- When a stack is chosen, record here:
  - Install / build / run commands
  - Test and lint commands
  - Directory layout
  - Code style rules not enforced by tooling
