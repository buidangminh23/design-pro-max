# Security

## Data and secrets

- The repository holds no personal data: no home or volume paths, emails, account names or machine names.
- Workflow secrets, by name only: `ANALYTICS_TOKEN`, `ANTHROPIC_API_KEY`. (.github/workflows)
- App Store Connect API keys stay outside every repository. (skills/apple/SKILL.md)
- The private research folder never enters the repository. (README Maintenance)
- Optional field learnings are off unless the user opts in, stay in the user's project and record no secrets, paths or identities. (shared/learnings.md)

## What an agent must get approval for

- Any `asc` command that creates, edits, uploads, submits, distributes, invites, expires, revokes, deletes, notarizes, publishes, spends money or opens a pull request: show the exact command and effect and wait for an explicit yes. The same applies before the Xcode disk cleanup deletes anything. (skills/apple/SKILL.md)
- Web-session or browser automation for App Store Connect only on explicit request, after a warning. (skills/apple/SKILL.md)

## What an agent must never do

- Run `asc install-skills`, or install anything because a part suggests another skill. (skills/apple/SKILL.md)
- Edit a third-party part. (skills/apple/SKILL.md, CONTRIBUTING)
- Run `npx skills --full-depth`, or install outside the host's own skill roots. (README)
- Put Apple logos or store badges from the icon library into a user's output. (skills/apple/SKILL.md)

## Supply chain

- Treat upstream changes as untrusted. A vendor update merges automatically only when no shipped file changes, or for gated Markdown edits that a pinned model reviewed, after 6 days and with no `vendor-hold` label; everything else waits for the maintainer. (CONTRIBUTING, README Maintenance)
- Images, fonts, media and archives are allowed only when reviewed in `scripts/lib/media.mjs`; the history check covers every commit. No symlinks. (CONTRIBUTING)
- Run `scripts/vendor-guard.mjs` and the IP lint before shipping. (README Maintenance)

## Releases

- Release only from a `vX.Y.Z` tag on `main` with green CI. Releases carry the ZIP and `SHA256SUMS.txt`, are verified after download, and are never prereleases. (CONTRIBUTING, README Maintenance)
- npm publishing uses trusted publishing (OIDC); the repository stores no npm token and passes no `--provenance` flag.

## Reporting

- Open an issue before contributing a change. (CONTRIBUTING)
- A private vulnerability reporting channel is not decided yet.
