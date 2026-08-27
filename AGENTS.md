# AGENTS.md

## Testing Notes

- Run the full suite with `SKIP_FREE_API=true pnpm test` (the flag is legacy-safe: the live-service `free-api.test.ts` was removed in the local-only refactor, so nothing currently depends on external network).
- Local-only hardening scan: run `pnpm check:local-only`; keep `src/utils/security/__tests__/local-only-guard.test.ts` and `scripts/check-local-only.mjs` policies in sync when touching provider/network code.
- The only AI provider type is `openai-compatible` with a loopback-enforced baseURL (`src/utils/security/is-loopback-origin.ts`). Do not reintroduce cloud providers or telemetry.
- Iconify icons are an offline tabler-only whitelist: after adding or renaming any `icon="..."` literal or curated icon, run `pnpm gen:icons` to regenerate `src/utils/iconify/generated-icons.ts`; the SSOT test (`src/utils/iconify/__tests__/offline-icons.test.ts`) enforces coverage and the guard tests ban `setFetch`/`backgroundFetch` outside `src/utils/iconify/offline.ts`.

## PR Notes

- PR titles must use conventional commit format, such as `fix(subtitles): ...`; avoid extra prefixes like `[codex]`.
- This fork does not publish to the upstream release pipeline; skip `.changeset/*` files unless re-enabling releases.
