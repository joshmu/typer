# Typer

A touch-typing web app for practicing with custom text. Track your WPM, accuracy, and progress.

**Live:** [typer.joshmu.dev](https://typer.joshmu.dev)

There are two games in it too:

- [Come True](https://typer.joshmu.dev/game). The road is a sentence, you ride along it by typing, and the words you choose come true. How it works is in [docs/game-design.md](docs/game-design.md).
- [Horde](https://typer.joshmu.dev/horde). Waves of creatures close in, and you type the word over each one to shoot it. How it works is in [docs/horde-design.md](docs/horde-design.md).

## Tech Stack

- **Framework:** SolidJS + Vite
- **Language:** TypeScript (strict)
- **Styling:** Tailwind CSS v4
- **The games:** three.js (Come True), Babylon.js (Horde)
- **Testing:** Vitest + Playwright
- **Linting:** Biome

## Development

```bash
pnpm install
pnpm dev        # Start dev server on localhost:3000
pnpm build      # Production build
pnpm test       # Unit tests (watch mode)
pnpm test:run   # Unit tests (single run)
pnpm test:e2e   # E2E tests (Playwright)
pnpm typecheck  # TypeScript type checking
pnpm lint       # Biome linting
pnpm format     # Biome formatting
```

Most of Come True's code, `src/lib/game/made/`, is written by a tool from a draft that is kept elsewhere. Don't edit it: [docs/game-move.md](docs/game-move.md) says how a change gets in.

## Version History

| Version | Branch | Tech Stack            |
| ------- | ------ | --------------------- |
| v1.0.0  | `v1`   | jQuery + Bootstrap    |
| v2.0.0  | `v2`   | AngularJS 1.x + Grunt |
| v3.0.0  | `main` | SolidJS + Vite        |

## License

See [LICENCE.md](LICENCE.md).
