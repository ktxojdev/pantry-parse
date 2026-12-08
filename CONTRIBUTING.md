# Contributing to `@ktxojdev/pantry-parse`

Thanks for considering contributing! This is a small, zero-dependency TypeScript library, so keeping changes focused and well-tested is appreciated.

## Local Setup

```bash
git clone https://github.com/ktxojdev/pantry-parse.git
cd pantry-parse
npm install
npm test
```

## Pull Request Guidelines

- Keep runtime dependencies at **zero** — only Node's built-in `node:test` and TypeScript `devDependencies` are used.
- Add or update unit tests in `test/index.test.ts` for any new feature or bug fix.
- Make sure `npm test` (which builds both `dist/` and `dist-test/` under strict TypeScript and runs all tests) passes before opening your PR.
- Use clear, descriptive commit messages and link the issue your PR addresses (e.g., `Fixes #1`).
