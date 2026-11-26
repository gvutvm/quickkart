
# AGENTS.md — QuickKart Development Rules

## Project identity
Build QuickKart as a production-quality academic quick-commerce platform.

Read README.md before implementing any feature.

## Architecture
- Maintain one shared Spring Boot backend.
- Maintain one PostgreSQL database.
- Maintain exactly two Android apps and two web applications.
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
