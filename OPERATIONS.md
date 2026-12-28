# Aegis 0.8 local release

## MVP requirements

A person who receives a suspicious message, email or link should be able to understand the warning signs and choose a safer next action. The responsive web app must accept a manual submission without sign-in, explain the result and allow the person to discard the draft. It must never open the submitted site, accuse a person publicly or take an account action automatically. Checking must work without uploading content. Storage, sync, contributions, extra permissions and payment each require a separate user action.

The engine counts each distinct signal once and treats ambiguous cases conservatively. Scores of six or more give High risk and three to five give Suspicious. Lower scores may require verification because of a link, limited coverage, short text or a media or interaction check. Too little context can return Unable to assess. Even a low result requires independent verification. The optional speech and image generation classifiers add no fraud points.

Acceptance checks cover input deletion, privacy of storage and network requests, keyboard and narrow-screen use, degraded operation, false warnings and missed examples. [The synthetic evaluation](EVALUATION.md) records observed errors. [The speech test](SPEECH-EVALUATION.md) is narrow. Neither measures field performance. See [privacy and incident response](SECURITY.md) for data flows and risks.

## Run and recover

1. Extract the server ZIP to a new private folder. From that folder run `node scripts/serve.mjs` with Node 24 or double-click **Start Aegis.cmd** on Windows. Open http://127.0.0.1:4175/ in the same browser profile each time. The server binds to loopback. Use a single running instance.
2. Saved local history and encrypted trust profiles belong to the browser. Export both in History before changing browsers or addresses. Keep encrypted profile passphrases and account keys separately. The project archive omits all three kinds of user data.
3. When the account service is used, its default database is `%USERPROFILE%\AppData\Local\Aegis\accounts.sqlite`. A custom `AEGIS_DATABASE` must point to a file in an existing private directory outside the application. Protect access to this directory. The database contains sensitive metadata in clear text.
4. To back up accounts, use Python 3.11+ and run `python scripts/account-snapshot.py PATH_TO_NEW_PRIVATE_COPY`. Use a protected, encrypted destination outside any shared folder. The command verifies SQLite integrity and refuses to overwrite an existing file. It does not encrypt the database. Keep retention short. The account key is still required to read synced history. With two-step sign-in, also retain access to the authenticator or its separate one-time recovery key.
5. To recover, stop the server, keep the original database and run `python scripts/account-snapshot.py --source PATH_TO_PRIVATE_COPY NEW_DATABASE_PATH`. Set `AEGIS_DATABASE` to that fresh absolute path before restarting. Restoring can revive deleted records. Reconcile deletions and provider state privately before reopening access. Verify a test account and the expected summaries. Roll back by restoring the previous setting.
6. Optional reports can be reviewed with `node scripts/review-patterns.mjs` from the same environment. Groups with fewer than five accounts are omitted. Use these suggestions to plan manual research only. The counts cannot authenticate an incident or a person.

## Warning list maintenance

In the full loopback edition choose Guard, then Warning list updates. Retrieve the public sources, compare dates and counts and approve the browser snapshot explicitly. The server reuses results for five minutes. Scheduled checks default to daily once enabled. Users can opt into a six-hour interval. Retrieval runs at startup and then checks hourly whether the selected interval has elapsed. A pending review pauses scheduled retrieval. Both sources must be less than 24 hours old for a new download. Previously installed lists still expire after seven days. Closing the app ends that process. Restore bundled lists to undo the browser update. Reload other tabs after switching. Manual project rebuilds are still required to update distributions and the extension.

## Controlled staging

No public deployment is configured. For a private trial, place a TLS reverse proxy on the same machine. Set `AEGIS_ORIGIN` to the exact external HTTPS origin without a trailing slash, `AEGIS_REGISTRATION` to a private random registration code of at least 24 characters, and optionally `AEGIS_PORT` for the loopback port. Forward the original Host and Origin. Reject unexpected hosts, limit abuse per client, discard fallback POSTs to /receive and disable logging of request bodies, credentials and query strings. Pass JSON to /api/ unchanged with a content length. The maximum encrypted push is 4,210,000 bytes. Protect secrets outside the project. Review proxy and backup settings with synthetic inputs before inviting anyone.

The optional supporter plan uses [Stripe Checkout](https://docs.stripe.com/api/checkout/sessions/create) and the [customer portal](https://docs.stripe.com/api/customer_portal/sessions/create). All checks remain free. In isolated staging, use a test secret in `AEGIS_STRIPE_SECRET`, a recurring monthly or yearly price ID in `AEGIS_STRIPE_PRICE` and an enabled cancellation portal. The supported currencies are INR, USD, GBP and EUR. Check subscription status after returning. Provider status is requested on demand. There is no webhook-based fulfillment. Active subscriptions must end before account deletion. Keep test and live databases separate. Live mode requires HTTPS, live credentials and `AEGIS_LIVE_BILLING=enabled`. Only simulated provider tests have run. Verify the real test environment, refunds, lost-key cancellation support and deletion before accepting payments.

## Release integrity and practice

In the full source directory, after building the four packages and standalone file, run `npm run release:sign`. With no external key, a new one-time Ed25519 key signs a SHA-256 inventory and the private key is discarded. Save the public fingerprint separately. To use a stable release key instead, supply `AEGIS_RELEASE_KEY` as an external Ed25519 PEM key path and, if required, `AEGIS_RELEASE_PASSWORD` privately. Do not place signing secrets inside the project.

Use a trusted copy of the verification script. Run `npm run release:verify -- FINGERPRINT` with the independently saved fingerprint before using a package. The check covers the standalone HTML and the Guard, Android test, iOS source and server archives. Rebuilding changes the bytes and requires a fresh signature. This protects a particular inventory and does not confer a store identity or independent publisher verification.

The optional practice exercise exports a local JSON file. With informed permission, run `node scripts/practice-results.mjs FILE1 FILE2` on copies provided voluntarily. The output groups choices and optional ratings without listing filenames. Never infer unique participants from the file count. Avoid sharing results for very small groups.

## Build and pilot

From the full source folder use `npm run build`, then `npm run android` and `npm run package:server`. The Android package uses a disposable test signer. To use an existing PKCS12 key outside the project, provide `AEGIS_KEYSTORE`, `AEGIS_KEY_ALIAS` and `AEGIS_SIGNING_PASSWORD` privately in the build environment. The store and entry passwords must match. Run `npm run android:signed` and verify the expected certificate separately. Keep the signing key and its backup private. For iOS, extract the source ZIP on macOS and run `bash check-build.sh` with Xcode and XcodeGen before device signing.

Before a public pilot, confirm rights and name availability, arrange a security review, test real phones, assign incident and support contacts and agree on withdrawal and retention. With consent, ask participants to check a benign message, a risky link and an ambiguous voice note, explain uncertainty, verify via a trusted contact and remove their data. Record misunderstandings, misses, false warnings, accessibility issues and removal failures without recording personal submissions. Pause the pilot for a leak, silent loss of saved data or misleading safety claims.
