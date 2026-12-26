---

name: verify-typer-release
description: Prove that a merged commit of Typer is really live at https://typer.joshmu.dev and works there - which commit is served, every page opens without errors, saved results and book places survive a reload, and how to roll back. Use after a merge or a deploy. It never deploys or rolls back. For a change that isn't merged yet, use verify-typer-site or verify-typer-game.
---

# Verify a Typer release

Siblings: `verify-typer-site` proves a checkout of the site before a merge, and owns the scripts used here; `verify-typer-game` proves Come True, the game at `/game`. Horde, the game at `/horde`, has `e2e/horde.spec.ts`.

Vercel builds every push to `main` and puts it live at <https://typer.joshmu.dev>. This skill only reads the live site. What it writes, it writes in throwaway browser profiles.

It needs `gh` and `vercel` logged in, `pnpm install` done, and a checkout whose site sources are those of the commit in question. After a merge, a worktree gives you one:

```bash
git fetch origin
git worktree add --detach ../typer-release origin/main
cd ../typer-release && pnpm install
```

## Launch

The deploy is the launch, and somebody else has made it by merging. Wait until Vercel says that it is done, which takes a minute or two. `<commit>` is the full or short SHA of the merge:

```bash
gh api "repos/{owner}/{repo}/commits/<commit>/status" --jq '.statuses[] | select(.context == "Vercel") | .state'
```

`success` means ready. `pending`, or nothing, means wait. `failure` is the end of this proof: report it with the address in `target_url`.

Then build the same commit here, to compare the live files with:

```bash
.claude/skills/verify-typer-site/scripts/typer.mjs up --built --as release
```

Details of that script: the Launch section of [verify-typer-site](../verify-typer-site/SKILL.md).

## Doctor

Is the live site the commit that you were told about?

```bash
.claude/skills/verify-typer-release/scripts/live.mjs <commit>    # without a commit: the head of main
```

`"live": true` needs all three to agree:

1. The commit's `Vercel` status is `success`.
2. The newest production deployment is of that commit.
3. The live page, and each file it names, is the same byte for byte as in the build that `up --built` serves here, and that build was made from this commit's sources. What has happened in the checkout since the build doesn't count.

How strong that is: the first two are what GitHub was told, and they stay true after a rollback. The third is what visitors get. The main script's name holds a hash that covers every other script, so one changed letter anywhere in the site's code shows. It has three limits. Files in `public/` are not compared. Commits that change only docs or tests build the same files, and can't be told apart: `previous.sameSources` says whether that is so for the release before. And a build with other versions of the tools could differ without any fault, so a mismatch means "look", not "wrong".

If it says that the build was not made from that commit's sources, you are on another branch, or built before you switched: use the worktree above, or run `down` and `up --built` again.

`previous.canRollBack` is `true` when the rollback command below could reach the project: `live.mjs` lists the production deployments with the same scope, which only reads, and finds the release before this one among them. If not, it holds the reason, and the exit code is 1 even when the commit is live.

## Drive

The [feature map](./features/README.md) has three features. Run them all on the live site:

```bash
.claude/skills/verify-typer-site/scripts/drive.mjs .claude/skills/verify-typer-release/features/pages.md --url https://typer.joshmu.dev
.claude/skills/verify-typer-site/scripts/drive.mjs .claude/skills/verify-typer-release/features/saved-data.md --url https://typer.joshmu.dev
.claude/skills/verify-typer-site/scripts/drive.mjs .claude/skills/verify-typer-release/features/sounds.md --url https://typer.joshmu.dev
```

Then prove on the live site what the release changed. The steps of `verify-typer-site` run there too, but for its `books`, which needs the test book:

```bash
.claude/skills/verify-typer-site/scripts/drive.mjs typing-test --url https://typer.joshmu.dev
```

With `--url` nothing is stubbed.

## Evidence

Everything lands under `$TYPER_PROOF`, or without it `~/code/artifacts/recordings/<branch>/`, as described in [verify-typer-site](../verify-typer-site/SKILL.md):

- `live-commit/<commit>.json`: the three answers, the files compared, and the rollback command of that moment.
- `pages/`, `saved-data/` and `sounds/`: a report, pictures and traces.

A release is proved when `live.mjs` says `true`, and all three features passed after that, on the live address. A pass on a local build is no proof of a release. State the commit and the time with it: the next merge ends its truth.

## Roll back

**Never run this as part of a verification.** Give it to the owner with what is broken, and let them decide. `live.mjs` prints the exact command for the release before this one:

```bash
vercel rollback https://typer-<id>-joshmu.vercel.app --scope team_jeRE1OMgJlBepc8N5i9mhpnv
```

What the owner should know:

- The scope is the team's id. Its name is also a user's name, and some logins refuse it ("You cannot set your Personal Account as the scope").
- It takes seconds and builds nothing. On this plan it reaches only the release just before this one.
- After it, merges to `main` no longer go live by themselves. `vercel promote <address of a deployment> --scope team_jeRE1OMgJlBepc8N5i9mhpnv` ends that.
- The other way is a pull request made with `git revert -m 1 <merge commit>`. It takes a build, and leaves deploys as they were.
- What people have saved in their browsers isn't rolled back.
- Afterwards, `live.mjs` for the bad commit must say that the files differ.

## Cleanup

```bash
.claude/skills/verify-typer-site/scripts/typer.mjs down --as release
```

Then `git worktree remove ../typer-release`, if you made it. Nothing was written to the live site, and the evidence stays.

## Helpers

| Script                                                             | Use                                                                           |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `scripts/live.mjs [commit]`                                        | is this commit what visitors get, and could it be rolled back? Exits 1 if not |
| `../verify-typer-site/scripts/typer.mjs`                           | the build to compare with                                                     |
| `../verify-typer-site/scripts/drive.mjs <file.md> --url <address>` | runs the steps                                                                |
