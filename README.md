# Fjalë

Fjalë is a local-first Albanian learning app. The first draft A1 unit includes six lessons and 48 exercises. Learn awards 10 XP on a lesson’s first completion and saves its vocabulary for review. Find saved words under **Dictionary → My vocabulary** and total XP under **Progress**. In **Review**, choose a queue, translation direction, and word or sentence cards. Use **Progress → Data backup** to download or restore a copy of your learning data.

## Get started

Use Node.js 24 LTS and pnpm 11.25.0.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

If Corepack is unavailable, install pnpm 11.25.0 with your Node package manager. Open the local URL printed by Vite.

## Verify

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium webkit
pnpm test:e2e
```

Linux CI uses `pnpm exec playwright install --with-deps chromium webkit`. See [TESTING.md](TESTING.md) for test coverage and manual checks.

## Preview and deploy

Run `pnpm build` and `pnpm preview` to try the production build. Offline use starts after an online visit successfully installs the service worker. Progress is stored in the current browser and origin. Clearing site data removes it.

In a GitHub repository, select **GitHub Actions** in **Settings → Pages**. Push to `main` or run **Deploy to GitHub Pages** manually. The workflow publishes `dist/` with relative asset URLs and hash routes such as `./#/dictionary`. Pull requests and pushes trigger the separate **Checks** workflow.

## Project guide

- [AGENTS.md](AGENTS.md) covers contributor instructions.
- [PRODUCT_SPEC.md](PRODUCT_SPEC.md) and [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) describe the learner experience.
- [ARCHITECTURE.md](ARCHITECTURE.md) explains routing, storage, and offline behavior.
- [CURRICULUM.md](CURRICULUM.md) and [CONTENT_RULES.md](CONTENT_RULES.md) guide curriculum contributions.
- [ROADMAP.md](ROADMAP.md) and [CHANGELOG.md](CHANGELOG.md) track planned and delivered work.
