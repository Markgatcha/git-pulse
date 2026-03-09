# Contributing to git-pulse

Thanks for your interest in `git-pulse` — especially if this is your first open-source contribution. This project aims to be approachable, well-documented, and production-minded.

## What makes a great contribution?

We value contributions that improve one or more of these:

- developer clarity and usability
- operational reliability
- documentation quality
- contributor experience
- test coverage and maintainability

Bug fixes, UX refinements, new command ergonomics, docs improvements, and infrastructure polish are all welcome.

## Before you start

1. Read the [README](README.md)
2. Review the [extended contributing guide](docs/contributing-guide.md)
3. Check open issues or start a discussion before large feature work
4. Confirm the change fits the project direction and command philosophy

## Local setup

```bash
git clone https://github.com/Markgatcha/git-pulse.git
cd git-pulse
npm install
npm run lint
npm run typecheck
npm test
```

## Standard contribution flow

### 1. Fork the repository

Create your own fork on GitHub, then clone it locally:

```bash
git clone https://github.com/<your-username>/git-pulse.git
cd git-pulse
git remote add upstream https://github.com/Markgatcha/git-pulse.git
```

### 2. Create a branch

Use a short, descriptive branch name:

```bash
git checkout -b feat/improve-watch-notifications
```

### 3. Make your changes

Please keep changes focused and coherent:

- fix the root cause, not just a symptom
- update docs when behavior changes
- add or update tests when logic changes
- preserve cross-platform CLI behavior

### 4. Run the quality checks

Before opening a pull request:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

### 5. Commit using Conventional Commits

We use Conventional Commits so release notes stay useful.

Examples:

- `feat: add repo filter to pulse dashboard`
- `fix: dedupe watch notifications across polls`
- `docs: improve getting started guide`
- `test: cover digest fallback rendering`
- `chore: upgrade semantic-release plugins`

### 6. Open a pull request

Your PR should explain:

- what changed
- why it changed
- how it was tested
- whether there are follow-up ideas or tradeoffs

Use the pull request template and keep the description practical.

## Code style

- TypeScript strict mode only
- `async` / `await` over `.then()` chains
- favor explicit domain models over loose objects
- use clear command-line wording and user-friendly errors
- avoid silent fallbacks that hide operational issues

Formatting and linting are enforced with:

- ESLint
- Prettier
- strict TypeScript

## Testing expectations

When you change behavior, add or update tests.

Current test stack:

- Jest
- ts-jest
- msw for API mocking

Focus tests on:

- command formatting
- GitHub API mapping and aggregation
- fallback behavior when external services fail
- utility behavior with edge cases

## Documentation expectations

If you change:

- command flags
- configuration keys
- auth behavior
- output format
- contributor workflow

...please update the relevant docs in `docs/` and, when needed, `README.md`.

## Proposing new features

If your idea is larger than a small isolated improvement:

1. Open a feature request issue
2. Explain the user problem first
3. Describe the proposed UX, not just the implementation
4. Call out any security, rate-limit, or maintenance implications

The best proposals show why the feature belongs in a terminal-first GitHub mission-control tool.

## Good first contributions

Great places to start:

- improve command help output
- refine dashboard layout or copy
- expand API mocking and test coverage
- add docs examples
- improve config validation or error messages

## Need help?

Open a draft PR early or ask questions in an issue. We would rather help shape a contribution early than review a large change late.

Thanks again for helping make `git-pulse` better.
