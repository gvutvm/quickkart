
# AGENTS.md — QuickKart Development Rules

## Project identity
Build QuickKart as a production-quality academic quick-commerce platform.

Read README.md before implementing any feature.

## Architecture
- Maintain one shared Spring Boot backend (`backend/`: Java Spring Boot + Flyway + JWT).
- Maintain one PostgreSQL database (running natively on Windows by default; Docker is deferred and optional).
- Configure backend database connections using environment variables.
- Maintain the 4-surface target architecture:
  - `customer-app/` (mobile app) + `customer-web/` (web app)
  - `rider-app/` (mobile app)
  - `admin-web/` (web dashboard)
  - `store-manager-web/` (existing web dashboard)
- Keep business logic in the backend.
- Use REST APIs with versioning.
- Maintain strict separation of frontend and backend responsibilities.

## Coding standards
- Write clean, modular, maintainable code.
- Use meaningful variable, class and function names.
- Avoid duplicated business logic.
- Validate all inputs.
- Handle exceptions properly.
- Never hardcode production data.
- Never expose credentials or secrets.
- Use environment variables for configuration.

## Development rules
- Never implement an entire feature only in the frontend.
- Every important action must persist to the database.
- Every API must have appropriate authorization.
- Every important business workflow must have tests.
- Never silently ignore build or test failures.
- Never delete working code without justification.
- Update documentation when architecture or APIs change.
- Update `docs/API_CONTRACTS.md` and `docs/DATABASE_SCHEMA.md` whenever new tables or endpoints are added.

## Quality assurance
After every milestone:
1. Build the affected application.
2. Run relevant automated tests.
3. Check API integration.
4. Check authorization.
5. Inspect application logs.
6. Verify the UI in the browser or emulator.
7. Fix errors before declaring completion.

## Collaboration
- Avoid modifying files owned by another active agent.
- Agree on API contracts before parallel implementation.
- Use Git branches/worktrees for independent work.
- Integrate and test all changes before merging.

## Reporting
At the end of each task, report:
- Files created or modified.
- Features implemented.
- Tests executed and their actual results.
- Known bugs and limitations.
- Remaining tasks.
- Exact commands to run the feature.
