@AGENTS.md

## Claude Code notes

- Project skills live in `.claude/skills/` (e.g. `release` for cutting an Android release).
- Project docs worth reading before larger changes: `docs/ARCHITECTURE.md` (ADRs), `docs/DATA_MODEL.md`, `docs/PLAN.md`, `docs/IMPLEMENTATION_STATUS.md` (what's done and what's left).
- The full test suite takes ~40s; prefer `bun run test:core` / `bun run test:app` or a single file (`bun run test -- tests/core/engine/score.test.ts`) while iterating, then run everything before finishing.
