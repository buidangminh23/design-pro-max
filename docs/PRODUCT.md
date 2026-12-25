# Product

## Who it is for

- People who use AI coding agents and want design skills that run in Claude Code, Codex and other hosts. (README)

## The job

- One skill per design, each in its own folder under `skills/`. The first is `apple`, a router for Apple-platform work.
- Spacing rhythm, an exact-icon catalog and a UI element catalog ship as further skills in the same repository. (README)

## Main flows

- Install a skill with `npx skills add ... --skill <name>`, from npm, or from a release ZIP with its checksum file. (README)
- `apple` picks one routing row (two only when a task truly spans both), reads that part's `SKILL.md` in full and follows it. (skills/apple/SKILL.md)
- Parts that need extra tools or accounts ship inactive and run an activation check first.
- Bundled skills follow their source repositories' releases through a daily sync. (README Maintenance)
- Third-party parts are pinned to a commit and checked weekly for updates. (README Maintenance, CONTRIBUTING)

## Deliberately not done

- Areas listed under "Not covered" in the router, such as narrated films, HLS delivery, Android and React Native, are out of scope. (skills/apple/SKILL.md)
- No Apple or design work goes into a separate repository; it goes into `apple` here.
- No product or skill name contains the word "Apple".
- No replica of apple.com and no copied HIG text, fonts, symbols, images, logos or Apple code.
- Unlicensed or restrictively licensed skills are linked, never copied.
- Skills that copy Apple material, are not MIT, are broken, or duplicate a better one are excluded.

## Invariants

- Vendored parts are MIT only, copied byte for byte with licence and attribution, and never edited; errata go in `vendor/sources.json`. (CONTRIBUTING, README)
- Bundled skills are never edited here; fix them upstream and release there. (CONTRIBUTING)
- The README states that the project is not related to `ui-ux-pro-max` and is not endorsed by Apple.
- A change reaches installed agents only through a published release, not a commit on `main`.
- The finished work is pushed and released without waiting to be asked, once the checks pass.
- A new published skill appears on the maintainer's website; a skill repository needs `web-card.json` with measurable, evidenced numbers.

See also `README.md` and `CONTRIBUTING.md`.
