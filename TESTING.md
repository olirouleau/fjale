# Testing

Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` from the repository root.

Vitest and fake IndexedDB cover schema validation, accepted answers, normalization and spelling feedback, word order, conversation routing, summaries, storage upgrades from versions 1 and 2, attempt metadata, concurrent XP award prevention, and vocabulary deduplication. Review tests use an injected clock to check all four rating intervals, early practice, due thresholds, persistent event history, and backup validation, merge, and replacement. Playwright runs against the production build under `/fjale/`. Install Chromium and WebKit, then run `pnpm test:e2e`. Both the desktop Chromium and iPhone 13 WebKit projects exercise navigation, width, theme persistence, all six exercise formats, retries, skips, lesson completion, practice, saved XP and vocabulary after refresh, adaptive review across modes and directions, favorites, backup download and confirmed restore, and offline reloads.

When making visual or platform changes, check a real iPhone for safe-area spacing, Home Screen installation, and behavior after disconnecting. Check keyboard navigation and both themes. Playwright's iPhone project emulates a phone viewport and input behavior.
