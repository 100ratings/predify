# Predify

The user requests Portuguese responses without em dashes or sentence-final periods

Before publishing a functional or visual update:

1. Run `npm run release` to increment the patch version and refresh cache-busting references, or `npm run release -- 1.3.0` for a chosen release
2. Run the relevant tests and `npm run check`
3. Publish all changed release files together, including package.json, version.json, version.js, HTML, updated imports and sw.js
4. Verify deployment and the version shown in Ajustes

Check version.json once on a real startup and on explicit Verificar only, no periodic version checks or foreground/online-triggered checks
Auto-apply only during the initial untouched visible startup window when safe, never during remote sessions, unknown remote state, sends, OAuth callback or edits
Manual Verificar only updates status and availability, Atualizar o app applies the detected newer semantic version via versioned URL and refreshed service worker
Keep the app-update build marker to prevent reload loops when obsolete HTML is returned, preserve localStorage/IndexedDB and the existing offline cache policy
The Atualizar o app button applies updates without clearing localStorage, credentials or catalog
Never commit Spotify tokens or Client Secret

Remote presentations use the Cloudflare Worker in cloudflare/, a single authenticated SQLite Durable Object owns each active presentation
When a remote key is configured, suspend the local Inject receiver, never silently fall back while remote status is unknown
Remote start snapshots the existing catalog and opening without modifying saved local data, stop must prevent any further polls or new Spotify writes
Keep test mode strictly read only for Spotify, never send Spotify credentials in test mode
Remote success requires an accepted Spotify PUT with snapshot_id, persist count deduplication and never automatically retry an ambiguous PUT after a restart
Keep both Cloudflare secrets and remote pairing keys out of git, tokens must be encrypted before Durable Object storage

The Inject receiver polls every 500 milliseconds only when visible, online, Spotify is connected and a playlist is selected, never overlapping requests, and automatically retries with backoff after errors
Inject test is read only and a changed counter must never trigger duplicate Spotify PUTs; keep last-success indicator tied to actual Spotify acknowledgment

The Inject auto-send path never reads or writes the manual word input, never clicks its submit button and does not render the manual preview, but builds from Inject value directly and PUTs to Spotify

The wake-lock button is removed from the interface, keep keep-awake.js and its module tests for possible future use
Do not initialize or request wake locks automatically, including on startup, ordinary taps, pageshow or visibility changes
Preserve any previously saved wake-lock preference without activating it
The presentation start and stop buttons share the same rounded shape and typography, retaining distinct action colors and their existing enabled/disabled conditions

When the iOS keyboard opens while the manual word input is focused, scroll only the inner scroll-area far enough to show the entire composer and Atualizar playlist button above the keyboard
Never apply this adjustment to other input fields, desktop views, the Inject auto-send path, or the non-keyboard layout

The final keyboard-open position was calibrated on an iPhone as +10 px below the automatically revealed manual composer
Apply this offset only while the iOS keyboard is open and the manual word input is focused, without any temporary overlay or saved calibration state
Keep the composer bottom measurement independent from the translation so reopening the keyboard never cancels the chosen offset
Keep Inject polling, Spotify actions, all other input fields and the keyboard-closed layout unchanged

Playlist metadata and up to five playlists of cached contents are saved locally, never fetch Spotify playlists automatically on a normal app launch or token refresh
Only an explicit reload, first selection without cached contents, or a completed new OAuth connection should fetch playlist data
Keep the manual pre-send backup fresh and validate the PUT snapshot_id, do not re-read the playlist after sending, cache updates only after an acknowledged write, clear the cache on disconnect or completed new OAuth connection
Only the manual pre-send backup may retry a Spotify HTTP 503 once after 1000 ms, retry the failed GET page only, never retry a PUT for 503, never add this retry to other playlist reads or the Inject/remote paths
Cached playlist names, contents and covers may be stale until explicit reload, indicate this in the UI

Diagnostics count HTTP attempts before fetch, responses and network failures separately, never count a cached action or cooldown block as an API request
Keep browser ledgers isolated per runtime to prevent simultaneous tabs overwriting counters, aggregate retained ledgers on export
Technical telemetry must use allowlisted operation labels and counters, never store URLs, playlist identifiers, auth headers or bodies, only the separate private attempt and Inject observation histories may retain input words for automatic inclusion in explicit diagnostic exports
Remote metrics are persisted in the Durable Object and returned through authenticated status, browser snapshots replace previous server snapshots rather than being added repeatedly
Counter coverage begins at instrumentation deployment, mark possible gaps after interrupted remote checkpoints, never imply these counters are Spotify quota units

Keep the automatic diagnosis export control visible, always include words in exported diagnostics without a checkbox, remove manual record start/end controls, detailed counters and read-only remote test collapsed under Diagnóstico avançado
Do not reintroduce a refresh counters button or direct playlist-link probe without user approval
Hide the remote key form while paired, provide Alterar conexão to reveal it without disconnecting
Poll remote status every 60 seconds when confirmed inactive, retain 2.5 seconds while active, unknown or after an error, and immediate explicit checks on startup, foreground and user actions

Record fixed, allowlisted send-block reasons and readiness transitions without changing send guards or recording words, playlist identity or raw error messages
Capture readiness transitions automatically, do not count these local events as HTTP calls
Disabled-button pointer events are best effort, never imply a missing pointer event proves the user did not try to send

Keep the daily Spotify Web API counter independent of diagnostic test recording, sum only spotify attempts from this browser and the latest remote daily snapshot
Exclude spotify-auth, Inject and Cloudflare control calls, preserve daily history for the last 14 calendar days with midnight in America/Sao_Paulo
Expose the daily history in Diagnóstico and exports without new network requests, show remote measurement time and missing or limited coverage rather than claiming complete account-wide totals

Keep the green latest acknowledged Spotify word above the remote presentation, right aligned, covering manual, local Inject and remote sends
Keep a separate persisted gray manual-only confirmation beside the manual initials, remote or local Inject events must never replace that manual history
Only confirmed Spotify writes update success indicators, remote lastValue remains a separate receipt indicator
Do not migrate the legacy combined success into manual history because its origin is unknown

Align all three last-word indicators to the manual composer's inner right edge at desktop and mobile widths
Remote receipt is a separate gray bold line below remote status with the same typography as manual confirmation, long words wrap leftward within each indicator without horizontal overflow

After an acknowledged manual send, clear the submitted manual input and render the empty preview, preserving both latest-success indicators
On failure retain the manual input and preview, never clear a different draft typed during the request or touch the manual composer from Inject or remote sends

Persist the last nonempty remote receipt independently from presentation session state, starting, stopping or expiring a presentation must not clear it
Restore the remote receipt on reopening, replace it only when status supplies another nonempty remote word, never promote it to an acknowledged Spotify success

On cold launch, startup.js sets the idle viewport before body parsing and holds the interface until synchronous local settings and playlist cache restoration finishes
Reveal before awaiting OAuth or any remote response, keep the 3-second fail-open fallback and no-JavaScript visibility, do not add startup Spotify reads or alter the manual keyboard layout
Serve ordinary launches and same-version static resources from the validated release shell first, bypass cache for version.json, OAuth and explicit transitions to a different release, never substitute a different version's modules
Record allowlisted startup timestamps and fallback status automatically after releasing the first-paint guard

Keep Últimas 3 tentativas de atualização as an independent collapsed section directly below the daily history
Show three deduplicated attempts ordered by attempt start time, retain up to 100 for diagnosis export, merge manual/local Inject with remote history, migrate the previous single record without clearing it
Persist remote history in existing storage checkpoints only, keep lastAttempt in status for older apps, never let a stale pending snapshot replace a completed result
Persist its word, origin, time and allowlisted result in the private history, automatically include words in user-initiated exports, merge by actual attempt timestamp so stale remote status never overwrites a newer manual attempt
Capture only existing send/backup/auth responses, do not add Spotify reads, retries or remote polls when opening the section
Remote outcomes persist independently of presentation sessions and survive stop/start, mark interrupted or ambiguous writes as unconfirmed, never as success or a guaranteed failure

Remote speed diagnostics retain the last 100 anonymous delivery timelines with Inject poll/detection, attempt preparation, token readiness, actual HTTP dispatch/response and confirmation timestamps
Capture timestamps around existing operations without adding calls, sleeps or storage writes, retain retries as separate HTTP entries and do not report missing confirmation as success
Export only allowlisted diagnostic fields, automatically include recorded input words in user-initiated exports and never credentials, keep timing details under Diagnóstico avançado
These measurements do not establish when the source Inject input occurred or when the Spotify client visually refreshed

Remote presentation choices are 15, 30, 60, 120 and 180 minutes, enforce the three-hour maximum on the server too
Expiration uses the persisted server deadline and alarms independently of any browser, do not send newly detected words after the deadline or after a token refresh crosses it
