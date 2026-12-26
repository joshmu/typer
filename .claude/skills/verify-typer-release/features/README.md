# Typer release verification map

What must be true of the live site after every release, whatever it changed. The features themselves are mapped in [verify-typer-site](../../verify-typer-site/features/README.md).

## Baseline preconditions

- The deploy is done and `live.mjs <commit>` says `"live": true`.
- No setup on the site: each step has a throwaway browser profile, and nothing is stubbed.

## Driving conventions

- Run a file with `.claude/skills/verify-typer-site/scripts/drive.mjs <path to the file> --url https://typer.joshmu.dev`.
- The names that a step can use are listed at the top of `drive.mjs`.
- Only read. No step may send anything to the site or to Vercel.

## Proof and skip reporting

- Name the commit and the time with every claim.
- `report.json` holds the address, each step's outcome, its notes and the console's errors.
- A step that fails because standardebooks.org is down is reported as not proved, never as passed.

## Feature entry contract

As in [the map of the site](../../verify-typer-site/features/README.md): a title, a paragraph, and the four sections `Sub-features`, `How to get to it (user POV)`, `Driving it with drive.mjs` and `Gotchas`.

## Features

- [Every page opens](./pages.md) covers each page by a click and by its address, the real library, and an unknown address.
- [Recorded sounds are there](./sounds.md) covers every file of sound that Come True can ask for.
- [Saved data survives a release](./saved-data.md) covers a result and a book place across a reload.
