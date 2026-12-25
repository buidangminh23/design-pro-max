# Design

## Repository layout

- `skills/<design>/` holds one installable skill; `designs/<name>.json` registers it. Create a new design with `scripts/new-design.mjs`. (README Maintenance)
- A design name is neutral: lowercase words joined by `-`, naming no brand mark, with its own icon rather than a brand logo. The `apple` icon is the single exception.
- Third-party parts live in hidden `.vendor/` folders so that hosts list `apple` as one skill.
- Edit the shared runtime only in `shared/`, then run `node scripts/gen.mjs`; never edit the copies or other generated files. (README Maintenance)
- No `.claude`, `.agents` or `.codex` folders and no `metadata.json` under `skills/`. (CONTRIBUTING)

## Own parts

- `PART.md` stays under 15,000 characters and has a contents list. The router body has the same cap. (CONTRIBUTING, test/token-budget.json)
- Every checker rule is in `rules.json` with level, evidence, check and fixtures. An error rule needs a passing and a failing fixture; write the failing one first. (CONTRIBUTING)
- Every number with a unit cites a ledger id. Ledger entries are in own words with an https source. (CONTRIBUTING)
- Never paste third-party text, CSS or tokens. (CONTRIBUTING)

## Checker output

- Checkers report through `shared/report.mjs` as JSON lines, state what the result proves and does not prove, and exit 0, 1, 2 or 3. (CONTRIBUTING)
- Checkers resolve Playwright from `--project`, install nothing and fetch no third-party page. (CONTRIBUTING)

## Motion

- Each motion class has its own timing and rules; do not apply control limits to narrative or scroll-linked motion. (shared/motion-classes.md)
- Under reduced motion every class stops moving on its own. (shared/motion-classes.md)

## Code and text

- Node 22 or later, ES modules, standard library only, no inline comments. (CONTRIBUTING, package.json)
- English for code, documents and commit messages; Conventional Commits. (CONTRIBUTING)

## README and badges

- README header: centred logo, centred `<h1>`, then two centred badge rows at height 20. The logo uses a relative path and is visually centred.
- The skill repository and its web card carry npm version, npm downloads, downloads per 30 days, Used by, skills.sh, GitHub views per 14 days and license. A badge with no data yet is left out, not shown as "not found".

## Alignment work

- Any layout or spacing work loads `design-spacing-rhythm`, states a Space Read line and measures before and after.
