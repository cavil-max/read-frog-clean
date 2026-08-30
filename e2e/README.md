# Read Frog E2E smoke tests

Audit harness that loads the **production `chrome-mv3` build** (`.output/chrome-mv3`) into a real
Chromium instance and verifies the local-only fork's user-facing features end-to-end against a mock
OpenAI-compatible endpoint.

## Run

```sh
# 1. Produce the production build (env must be free of WXT_*_API_KEY vars — the
#    check-api-key-env build plugin hard-fails otherwise).
pnpm build

# 2. Run the suite.
pnpm test:e2e            # == playwright test --config=e2e/playwright.config.ts
```

Add `--debug`, `--reporter=html`, or a single spec name after `pnpm test:e2e --` as usual.

## Browser prerequisites

There is no system Chrome in this container, so Playwright's bundled Chromium is used
(`channel: "chromium"`, full build, new headless mode).

- Playwright 1.60.0 is pinned on purpose: it maps to the `chromium-1223` browser revision that is
  already present in `~/.cache/ms-playwright`. Do **not** bump `@playwright/test` — a newer
  revision requires re-downloading ~170 MB from the (very slow) Playwright CDN.
- The bundled Chromium links system NSS/NSPr/ALSA libraries. On machines that lack them (e.g.
  minimal containers), stage the Ubuntu libs into one dir (`apt-get download libnspr4 libnss3
libasound2t64 && dpkg-deb -x` each) and point `E2E_PW_LIBS` at the directory containing
  `libnss3.so`; the fixture injects it via `LD_LIBRARY_PATH`. Without `E2E_PW_LIBS` the system
  library resolution is used. (`sudo install` of OS deps is not needed for this path.)

## Design (index)

- `playwright.config.ts` — single worker, no retries, long timeouts; the extension plus both mock
  servers are shared per test.
- `fixtures/mock-llm-server.ts` — zero-dependency `node:http` server on `127.0.0.1:0`. Implements
  `GET /v1/models` and `POST /v1/chat/completions` (SSE for `stream: true`, JSON otherwise) in the
  exact request-response shapes the `@ai-sdk/openai-compatible` client reads (see
  `src/utils/providers/model.ts`). Every request is recorded for assertions.
- `fixtures/test-site.ts` — static English page served on `127.0.0.1:0` with
  `[data-para="1..5"]` paragraphs.
- `fixtures/extension-fixture.ts` — `launchPersistentContext` with
  `--disable-extensions-except/--load-extension=.output/chrome-mv3`, extension id derived from the
  background service worker URL, `seedProvider()` which points the bundled
  `openai-compatible` provider at the mock endpoint (baseURL loopback-validated per
  `src/utils/security/is-loopback-origin.ts`, model `mock-model`), and console/page/SW error
  collection.
- Specs: `popup`, `options`, `floating-ball`, `paragraph-translation`, `sidepanel`.

## Known gap (marked fixme)

`sidepanel.spec.ts` → "AI sidepanel chat streams a reply for a typed message" is marked
`test.fixme`: the sidepanel entry is a placeholder (`src/entrypoints/sidepanel/main.tsx`) and no
chat feature exists in this fork. The suite is otherwise green; flip the fixme back to a live
audit when chat ships.
