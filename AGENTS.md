<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

Tuqo deployment test
- Project photo uploads preserve byte-derived MIME and extension when browser compression falls back; keep the existing same-origin upload transport but stream photo bodies to Storage without server buffering (30-second no-progress guard), start the 15-second backend limit only after the last body byte (slow uplinks are not backend timeouts), and log photo-upload diagnostics (bucket, size, MIME, status, sanitized response, body/upstream ms) without changing text saves.
- Same-origin backend proxy failures keep the 15-second upstream limit, never retry writes, and log only request ID, phase, sanitized endpoint and network code; project saves require a returned row before reporting success, so ambiguous writes remain unconfirmed.
- Bulk price changes use admin-authorized transactional database RPCs with immutable price backups, operation IDs and row-version checks; only price_items.price changes so existing calculators and saved documents remain compatible.
- Client review moderation reuses published_at as the displayed review date (created_at fallback before publication); preserve it on status changes and use shared Moscow calendar-day helpers so no schema change or viewer-timezone shift is needed.
- Homepage reviews use a serializable success/error snapshot transferred through router dehydration before hydration; keep failures local and retries available so SSR and the first browser render agree without changing other queries.
- Finance membership removal deletes only the project_participants link through the existing authenticated server transport and verifies it reads back absent; keep historical participants separate from active membership so balances and reports retain all operations.
- GigaChat (src/lib/ai-check/providers/gigachat.server.ts) is an optional server-only advisor for panel-validator: its advice never changes validator status/checks or the project; missing GIGACHAT_AUTH_KEY means unavailable, not an error.
- Single-line rendering embeds imported library SVG paths with uniform transforms and exact SVG endpoints; use the Doc1 column pitch, right-origin input layout, and shared column centers for the group table, without importing reference devices or changing project topology. Scope marker IDs per occurrence to preserve geometry and avoid false connections.
- Single-line preview and SVG export must not switch to legacy rectangle symbols on validation errors; render available circuits with the shared library generator, or return no drawing if rendering is impossible, so incomplete data never changes symbol geometry.
- Finance documents (reports and single income/expense/refund/transfer operations) are signed server-side with versioned keys (key_version; new docs use FIN_DOC_SIGNING_KEY_V2, v1 key verify-only): the server re-reads operations, stores fingerprint, QR-token SHA-256 and HMAC in finance DB `finance_documents` (DDL in docs/finance-documents*.sql); public /verify/$id reveals only status/type/date/check code and returns valid only when QR token, record signature and operations fingerprint all match.
- Estimate QR codes point to the permanent customer token (/klient/$token, table customers resolved by normalized phone/email via DB trigger), never to estimate/order numbers; estimate authenticity is a separate server HMAC (ESTIMATE_SIGNING_KEY) over the specific version — keeps QR stable across new orders while signatures stay version-specific.
- Object-ledger calculations live in finance-objects-core as a pure additive layer, separate from legacy participant balances; do not wire new finance tables or operation types into production until the external database constraints and transactional write boundary are verified.
- Shield Designer calculations remain pure and additive in shields/core.ts, reuse existing panel types, audit explicit DIN coordinates without rearranging devices, and use integer kopecks with unknown prices kept distinct from zero; this preserves the legacy designer and avoids silent placement or pricing corrections.
- The active designer (PanelDesigner/PanelDesign) reaches the core only through the pure adapter shields/from-panel-design.ts (1-based rails → 0-based, reserve items skipped, rubles → kopecks), integrated stage by stage beside legacy calculations; saved panel_designs JSON stays unchanged.
- vite.config.ts uses node_server outside Lovable or when NITRO_PRESET is set, and cloudflare-module into dist/ inside the Lovable sandbox, so Lovable preview deploys while independent builds stay native.
- VPS/REG.RU production archives must be built with LOVABLE_SANDBOX and DEV_SERVER__PROJECT_PATH unset and NITRO_PRESET=node-server, because the Lovable build environment silently forces the cloudflare-module preset; otherwise the bundle cannot run under `node .output/server/index.mjs`.
- Shield Designer stage 2 shadow check (shields/shadow-check.ts) verifies equipment composition, quantity, width and placement only, runs in dev beside legacy code without UI output, and never prices equipment; the price list holds installation works only.
- Work videos live in the private `work-videos` bucket with metadata in `project_videos`; public playback goes through /api/public/video/* which 302-redirects to a signed URL (storage policy only signs published works), so the worker never buffers video and Range requests work.
- Portfolio-specific full-photo presentation stays scoped to its project slug; tall full galleries render without scroll-reveal gating so small viewports cannot leave the work invisible.
- Project photo saves use a user/project/file-hash scoped pending identity and fixed metadata UUID; recover ambiguous writes by reads, never automatic re-upload, so browser reloads cannot silently duplicate stored photos.
- Portfolio ZIP imports run only through the admin-bearer server route with existing RLS, verify the archive CHECKSUMS.txt, require a read-only preview plus downloaded backup and explicit confirmation, preserve matched UUIDs/public URLs, and never delete old Storage files.
- Public portfolio reads (list, detail, homepage projects and sitemap) use an atomic server-only PORTFOLIO_* override; private portfolio media relays through the configured source's publication-checked public endpoints, so no global database keys, admin writes or Storage policies change.

- REG.RU builds must set VITE_SUPABASE_URL/_PUBLISHABLE_KEY/_PROJECT_ID to the main site database, because the sandbox .env bakes the Lovable Cloud preview database into the browser bundle.
- Production portfolio uses own-Storage mode (PORTFOLIO_MEDIA_ORIGIN equals PORTFOLIO_SUPABASE_URL) with PORTFOLIO_SUPABASE_SERVER_KEY_VAR naming an existing server variable, so the main database's RLS needs no change and no secret is written to files.
- Price catalogue restores into the main site database run through scripts/price-restore/restore-to-main.py (dry run by default, existing rows keep their IDs, new rows take the source ID, never deletes), because the agent's SQL tools reach only the preview database and reruns must not create duplicates.
- The main site database lacks price_change_batches and its RPCs until docs/price-history-production.sql is run there by the owner; never hide the history error in the UI instead.
- Public admin compatibility checks only verify existing roles; the legacy bootstrap RPC is read-only and blocked by the site proxy so an empty role table cannot promote a registrant.
