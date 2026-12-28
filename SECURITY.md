# Aegis 0.8 privacy and release review

## Scope and data flow

```text
Manual text, system share or picked media
  → transient local draft, explicit Run check
  → language rules + URL parsing + local domain hashes
  → optional local worker models and English OCR
  → warning categories and recommended actions
       → discard on exit
       → Save summary in plain browser storage, if requested
       → Save to profile in a separate encrypted vault, if requested
       → export a file or open the share sheet, if requested

Browser navigation → opted-in Guard service worker → local warning badge and notification
Android preview → opted-in listener → local pattern match → generic notification
Account key → browser HKDF → sign-in token → server token digest
                           → history key → approved encrypted merge → server SQLite
Optional circle and pattern actions → fixed labels and membership → server SQLite
Optional checkout → provider-hosted page → customer reference on server
```

The website requests static files from its own origin. The standard checker keeps submitted content and domain comparisons in the browser. The optional PC certificate tool sends a separate same-origin POST to /api/certificate only on request. The body contains the hostname and base64 certificate, without the URL path, query or filename. The loopback server accepts one public X.509 certificate, checks names and validity dates, returns a no-store response and does not persist the input. The browser clears the selected file on removal, Clear, successful link check or leaving the checker. This does not establish which certificate a site currently serves. An installed PWA share is a multipart POST intercepted by the service worker. A transient entry is redeemed with a random handle and removed after reading. The worker schedules deletion after 45 seconds and loses its in-memory inbox if terminated. The launch fragment is cleared. An absent service worker can cause the browser to deliver a share POST to the origin instead. Use only loopback or a controlled origin that rejects and discards such POST bodies with body logging disabled. No hosted service has been deployed.

The web interface is cached for offline use. The user may opt to cache additional model and runtime assets in Guard. The service worker verifies downloaded pack assets against hashes from the build and removes superseded cache versions. Browser eviction can remove files. The normal HTTP cache is separate. Registered domains are shown only in the live result. Family advice exports exclude submissions. User-requested recovery checklists include the incident category and completed steps. LocalStorage holds theme, optional summaries and opt-in encrypted profiles. Closing the page removes the current draft from app state. This cannot erase a clipboard, browser snapshots, downloaded files, external backups, or every memory copy. Theme and unencrypted summaries are readable by other users of the same browser profile. The vault uses PBKDF2-HMAC-SHA256 with 600,000 iterations, a 16-byte random salt and AES-256-GCM with fresh 12-byte IVs. It locks when the page becomes hidden. Exported backups require the original passphrase. Import is supported into an empty vault. Lost passphrases cannot be recovered. Other open tabs and compromised hosts remain risks.

## Optional account service

Manual checks require no account. Server mode provides a separate account screen. The browser generates a random 256-bit key and uses HKDF-SHA256 with separate labels for authentication and history. It sends a reusable bearer token to the server, which stores its SHA-256 digest. History uses AES-256-GCM with a fresh random 12-byte IV and authenticated account ID and revision. Server updates require the current revision. A malicious server could still replay an older complete snapshot or change the client code. Trust the serving origin. The server can see account IDs, ciphertext size, revisions and request timing. Local summaries remain readable in the browser after sync.

Two-step sign-in is optional. During setup the server generates a time-based authenticator secret and a separate one-time recovery key. It stores the encrypted secret, a recovery digest and the last accepted time step. Authenticator sessions use in-memory tickets that expire after 15 minutes. Using the recovery key with the account credential removes the second factor and revokes those sessions. It cannot replace a lost account key.

Leaving the account page, pagehide or the 15-minute timer clears the active client session. The token remains valid if copied. Account key replacement re-encrypts the synced copy at the next revision and updates the authentication digest in the same database transaction. This revokes old credentials for future server requests. It cannot erase previously downloaded data, stop requests already accepted or revoke just one device. There is no key recovery. A copied sign-in token is powerful and must be protected. Old backups can restore a previously revoked credential. After restoring a backup, verify control of the account and replace the key before resuming sharing. Without the second factor enabled, a stolen token can read ciphertext and manage or delete an account. A stolen account key can also decrypt history. Account deletion removes active database records, including the circle if owned. It does not erase local copies, other people's exports or old backups. A payment provider can retain records separately. Use invented data for trials.

Circle members receive pseudonymous IDs, reminder categories and expiry times. The service stores invitation digests for 15 minutes. Preset reminders expire after 24 hours and the group retains up to ten. Optional pattern reports store one channel, category and expiry per account. They expire after 30 days. The operator can see individual rows. The review command groups at least five reports per category and channel. These counts are unverified and never change risk scores. The service filters expired rows, purges on initialization and authenticated requests and sweeps every minute while active. Offline databases and backups can retain expired rows longer.

Work circles accept one optional category per member, separate from general reports. Organizers see totals for categories with three or more active contributions. The operator can read individual records. Changes in small counts can reveal who contributed. Reports expire in 30 days and are removed on withdrawal, departure or group deletion. Personal JSON exports include readable synced summaries, a general pattern report, the member's work report and their own visible reminders. Practice answers remain in memory until the exercise ends or the view closes. Download requires a separate opt-in. Downloads are unencrypted and outside Aegis retention controls.

## Guard and domain updates

The local web server can download two fixed public sources in response to an empty, same-origin JSON request to /api/warning-update. Remote providers receive server network metadata. They receive no checks, browser addresses or account keys. Optional scheduled checks store the last attempted retrieval time and a separate six-hour opt-in in localStorage. Existing daily preferences retain their original interval. No new list takes effect without a separate Apply action. The browser checks date, entry count, ordering and format before caching a reviewed update. These checks cannot guarantee that the upstream data is accurate. A compromised local origin or computer remains a risk.

The extension can compare the first and final addresses during a server redirect by using [Chrome navigation events](https://developer.chrome.com/docs/extensions/reference/api/webNavigation). It keeps a temporary result for up to 30 seconds in the worker while awaiting navigation. The popup uses a session record keyed to the tab and document that excludes URLs. It ignores results after 60 seconds and clears them on new navigation, tab closure or revocation of navigation access. A worker restart, a very slow page or an intermediate redirect can leave gaps. Page inspection and navigation are separate permissions.

## Recording review

Video transition review compares low-resolution frame samples. Only the time interval of the largest sampled visual change appears in the temporary result. It adds no fraud points. The selected file is played only on request through a temporary browser object URL. Closing the player, replacing the file or leaving Check revokes that URL. The optional transcription worker receives mono samples, runs the local model and returns editable English text. Cancelling terminates the model worker. An in-flight native decode may finish before its output can be discarded. The app does not request microphone access. The embedded credential verifier runs in a local worker. Remote manifest resolution, online certificate status checks and signer trust verification are disabled. A valid binding does not establish truth or identity. Original recordings, machine transcripts and edits are excluded from history, trust profiles, feedback and family advice. Risk categories may still reveal something about a submission.

The app can display up to three saved checks in a collapsed section on the home screen. Opening this section reveals summary metadata to anyone viewing the screen. History filters affect presentation only.

## Risks and controls

| Boundary | Control and remaining risk |
| --- | --- |
| Web inputs | Text limits, fixed explanations, no link navigation, limited MIME types, file signatures, size and duration limits. Malformed input can still affect native decoders, OCR, CPU and memory. Review parsers and test low-memory devices. |
| Browser Guard | Active tab and context menu by default. Navigation and notification permissions optional. The optional form inspection uses scripting on the active tab only after a separate button click. It looks at top-level field types, form destinations and methods without reading field values. Page inspection requires its own click. It reads top-level text and selected markup attributes in an isolated world, skipping editable regions and input values. Page text can contain personal data. Only aggregate numeric features return to the popup. No automatic DOM inspection runs. A separate opt-in requests webRequest and host access to examine up to 20 top-level redirects and browser-provided connection details locally. A recent certificate fingerprint may indirectly identify a site. The popup ignores expired results, although session storage may retain them longer if the worker stops. Selected-item summaries reside in session storage until read, tab close or browser exit. Display expires after a minute. Warnings can arrive after a page loads. |
| Android | No internet permission. A system notification grant is broad. App logic checks only three package IDs, only after explicit opt-in. Android may suppress sensitive notifications. Review OS and store policies before distribution. The test signer is ephemeral. |
| iOS | Source uses a bundled page with an extension-local share. No cross-app monitoring. Validate code signing, system share behavior, callback ordering, downloads and memory limits in Xcode. |
| Model integrity | Pinned model revisions and SHA-256 checks in inference. Static runtime integrity depends on the distribution server and application build. Review model provenance and licensing before redistribution. Never treat an AI-origin output as an accusation. |
| Threat feeds | Maintenance-only HTTPS retrieval with date, count and size gates. A poisoned feed can still lead to false positives. A local updater compares timestamp and volume with the previous lists and saves a checksum-verified recovery copy. The updater attempts rollback if tests or packaging fail. A checksum does not authenticate the publisher. Snapshot files and build artifacts need independent review before distribution. |
| External dependencies | npm lockfile, dependency audit, bundled resources and notice files. The local checks cover selected regressions. They do not constitute an independent security assessment. |
| Account API | Local-only listener, strict origin and Host checks, length limits, parameterized SQLite statements, no-store responses, global and account rate limits. A shared server requires HTTPS, registration control, per-client abuse controls and independent review. Local software can forge browser headers. |
| Billing | Disabled by default. Server selects the price, checks subscription status and redirects only to designated provider origins. Tests use simulated responses. No live transactions or automatic access changes. |

## Reporting and response

For a local issue, prepare a minimal reproduction using invented content. Note the build, OS, input type and observed result. Do not include real messages, identity documents, passwords or one-time codes. Flag result creates a local JSON feedback file for explicit review. No recipient or remote endpoint is configured.

Before launch, assign a monitored disclosure address, an incident owner and a private intake channel. For a suspected leak or poisoned release, pause distribution, isolate the affected build, verify the source and checksums, and replace it with a reviewed build. Assess impact, coordinate any required notices, publish a correction and add a regression test. Do not request a user's original media to reproduce the issue unless a separate consent and deletion process is in place.
## Saved page source

The Link checker processes pasted HTML as plain text in memory. It never inserts it into the DOM, runs scripts, resolves DNS or follows resources. The checker examines a bounded prefix, so hidden elements, malformed markup, script-built pages and omitted sections can mislead it. Saved history contains reason codes, never HTML. Clear sensitive information before pasting. Aegis cannot prove that pasted content belongs to the stated address or that it represents what a visitor would see.
