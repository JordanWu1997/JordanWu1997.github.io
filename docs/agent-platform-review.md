# Agent platform review · 28 December 2026

## Design direction

Keep the static portfolio, Atelier Paper and Observatory Night themes, and Noir. Give the conversation first priority. A visitor should learn who Jordan is, see evidence, and open his work. An owner should describe a change, see its scope, approve it and verify the public result.

## Implementation status · 28 December 2026

The first five delivery steps are implemented in the working tree. This section records current behavior; the findings below describe the starting point and retain the original decision record.

- Visitor Ask and owner Co-Work now keep separate histories and retrieval scopes. Ask uses published context even when the owner is signed in. The homepage presents Ask and direct work and résumé links in the first view.
- One publication rule filters draft projects and notes across pages, feeds, graph, Open Graph paths, search, and agent exports. MCP project lookup reads the built public project index. The public GitHub export uses explicit inputs, and the ordinary backup excludes Sparks and Noir memory and requires an encrypted remote for those files.
- Owner tool calls validate the advertised tool, arguments, authentication, and session before execution. Agent text edits produce a revision-bound review. The owner approves a save, then explicitly publishes all saved changes through a staged build. Studio shows the scope, before and after text, retry and refresh controls, and a link to the published page. A saved draft remains private until publish.
- Shared profile facts feed the homepage, résumé Markdown, and agent exports. The public system prompt asks for brief sourced answers and acknowledges unsupported claims. The build and verification report now identify fixture availability separately from model results and record the context revision.

Checks completed in an isolated copy of the project: 13 Python unit tests, synthetic publication tests, a real Astro and Pagefind build, six pipeline gates, Chromium at 320×568, 390×844 and 1280×800, a synthetic unpublished project and note scan of every built output, and a browser-driven owner preview, approval, publish, and export update. A live configured model answered an English introduction, a Traditional Chinese project question, and an unsupported claim; a real model owner request produced a review without changing the source. The five curated answer checks passed 5/5 against the tested context revision. Tests wrote no changes to the live build or production server.

Before a production release, check the deployed proxy and trusted header configuration, the real encrypted backup destination and restore path, and the production owner login. This host currently lists only `gdrive:`; the required `gdrive-crypt:` remote is not configured, so the updated backup job will stop before uploading private records. The broad extraction of FloatingAgent and Studio into smaller modules remains follow-up refactoring; the current workflow has been changed and tested without that large split. Persistent memory, scheduled actions, and retrieval indexing remain later work after measurement.

## Combined decision record

Reconciles section 13 of ~/Purrfolio_Architecture_Audit.md with the local working tree. The earlier audit referenced GitHub main. Use the local file and function names below when implementing. The priority order here supersedes the earlier schedule. Keep Astro, Python, existing routes and streaming events.

### First change — make Ask a reliable visitor preview

Ship one small change across FloatingAgent and /api/chat. Start with failing tests. Use synthetic public and private phrases and a mock model. Switch from Co-Work to Ask, reload, sign out and sign back in. Assert that the private phrase never appears in the Ask transcript, outgoing messages, model context or citations. Retire the old mixed session key. Keep private retrieval available in the owner workspace. Verify the owner can still resume editing while signed in. This closes S-03 and the authenticated Ask portion of S-01.

### Next changes in delivery order

| Order | Earlier IDs | Work and completion check |
|---|---|---|
| 2 | S-01, S-02, S-04, D-01, D-02 | Define which content may appear publicly. Use a shared publication rule for Astro routes, feeds, graph, search and agent exports. Serve MCP projects from a built public index. Exclude Studio navigation from offline caching and retire old caches. Use explicit public sync inputs and move private records into encrypted backup coverage. Test a synthetic private note, Spark and unpublished project across outputs, offline navigation, sync dry run and isolated restore. |
| 3 | C-01, C-02, S-05 | Require owner identity and allowed tools at dispatch. Reject malformed arguments and unavailable tools before execution. Add a total deadline and explicit incomplete result. Test with a mock provider and verify zero writes on rejection. Confirm proxy configuration and trusted headers against the running deployment. |
| 4 | A-01, A-02, A-03, D-03 | Start with “Shorten my bio.” Preview a revision-bound patch, save an approved draft and explicitly publish from a staged build. Distinguish saved changes from rebuilds. Verify that unrelated drafts stay private, stale proposals fail, repeated approval is safe and a failed release keeps the previous version live. Then extend to other tools. |
| 5 | C-03, T-01 | Ship the homepage and Studio improvements below. Visitor layout can proceed alongside steps 1–2. Extract modules as each workflow changes. Run deterministic tests from step 1 onward. Add live answer and end-to-end checks before release. |
| 6 | R-01, M-01 | Measure retrieval misses and latency before adding an index. Defer persistent personal memory and scheduled actions until publication, access and recovery checks pass. |

### What changed or needs qualification

- S-01. The note schema has a draft flag. llms-full.txt.ts, RSS, note routes and graph exclude drafts. Every published note is still eligible for public chat. Decide whether any published notes should be excluded from chat separately. Removing a note from chat alone leaves its public URL accessible.
- S-02. handle_mcp_tool_call reads project Markdown from source. The project schema currently has no draft flag. The concern is divergence from the live build. This review found no evidence of an actual private project disclosure.
- C-01 and C-02. /api/edit/agent-cowork checks authentication. run_agent_crud_sse advertises active_tools but calls execute_agent_tool without checking membership and converts malformed JSON to an empty object. A summary fallback exists after tool calls. Verify individual action outcomes before reporting success.
- R-01. The existing dist/llms-full.txt measured 323,746 characters against a 500,000-character cap. Check for missing sources before optimizing ranking. Add a build warning before the cap is reached.
- S-04, S-05 and D-02. public/sw.js caches successful navigations including Studio. This establishes a caching risk, not proof that private responses were stored. server.py reads forwarded headers. scripts/backup-gdrive.sh includes an encrypted remote but ordinary mirror exclusions omit sparks.json. Actual proxy behavior, remote encryption and restore availability need deployment checks.

## Detailed UX and implementation findings

1. **Separate conversation history and retrieval by audience.** FloatingAgent.astro:6139, 7187 and 7252 restore one session history and send the last eight messages to either endpoint. Switching modes can carry private editing text into Ask. server.py:7836 also adds private material to ordinary authenticated Ask when enabled. Give public Ask a public-only retrieval policy even for a logged-in owner. Keep owner history in a separate session and clear it on sign-out. Test with a unique draft phrase across mode changes, reload and logout. Check rendered bubbles, request bodies and citations.
2. **Put review before writes.** server.py:4470 checks for an opening Markdown delimiter, writes the patch and commits it. The deletion approval queue at 4364 already offers a starting point. Make “Shorten my bio and update my résumé” generate a single review with affected pages, before/after text and preview. Validate against content schemas, bind approval to the original revision, reject stale changes and allow cancellation. Show Draft saved, Publishing, Live or Failed with a link to the verified page and a restore action. Test cancellation, intervening edits, failed builds and repeat approvals.
3. **Bring Ask into the first viewport.** In existing dist Chromium checks the input started at y=1142 on 390×844 and y=737 on 1280×800. Move the form immediately below the name and one sentence of biography, before the slideshow and secondary links. Give the input a persistent accessible label. Try “Who is Jordan?”, “Show me something he built” and “How did he move from physics to AI?” Keep résumé and work accessible directly. Use the same conversation on submit with focus on the answer and a clear return to the page. Collapse trace, pet care and voice settings behind secondary controls.
4. **Make failure useful.** FloatingAgent.astro:7259 interprets every unsuccessful HTTP response as an offline Tailscale model, including rate limits. Distinguish busy, unavailable and invalid requests. Offer a direct résumé link and prefilled local search. On a static deployment show local options immediately. Test keyboard submission, retry and focus recovery on both screen sizes.
5. **Make the owner’s first action obvious.** Studio opens around Notes and its guide explains icons and layouts (studio.astro:70–105). Lead with “What would you like to change?” and show the current page, selection and draft status. Offer “Update this page” from the authenticated public view. Show the resolved target before applying changes. Keep manual editing and history one click away.
6. **Use one professional profile.** llms-full.txt.ts:25–34 embeds dated employment and education copy directly. Move shared facts into typed profile data consumed by résumé, public agent context and homepage. Include source paths and distinguish Jordan’s work from agent-authored logs. Test that one employment edit updates every output after publish.
7. **Measure answers and tasks.** verify-pipeline.mjs:774 counts fixtures. The saved December 25 evaluation passed 4/5. Report fixture availability and actual model scores separately with revision and date. Add a visitor journey that checks identity, contribution and working evidence links, plus a Studio journey that checks preview, cancel, approve and publish. Include Traditional Chinese, an unsupported claim and service failure.

## Incremental structure

- Start with conversation boundaries. Extract session state, request construction and stream handling from the 7,764-line FloatingAgent into src/lib/agent alongside existing speech helpers. Keep Noir’s animation in src/lib/kitty. Share one composer between home and Studio with explicit audience and target.
- Move proposal validation, approval and publication from the 7,943-line server.py into Python modules. Keep HTTP handling thin and reuse the same validation for manual and agent edits. Keep MCP’s public tools read-only. Start with one text patch before extending to multi-file changes.
- Split the 10,292-line studio.astro by task into workspace, editor, review and settings. Keep selected document and unsaved changes under one owner. Preserve current routes and event names during extraction.
- AGENT_COWORK.md already points to /studio/. Reconcile its Tailscale Funnel instructions with the deployment guide. Mark PLAN.md as historical. Its /projects/ and /habits/ routes differ from the built site.

## Verification scope

Read-only source and handoff review plus local Chromium against existing dist with unavailable APIs. Both widths opened chat on Enter without horizontal page overflow. Prior verification logs describe a different snapshot. Live model quality, authenticated editing, assistive technology, physical devices and production publishing require separate checks.
