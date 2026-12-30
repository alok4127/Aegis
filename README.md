# Aegis 0.8.0 · local test build

[Watch the app check a message](https://alokramtekeportfolio.vercel.app/assets/demos/aegis.webm) · [Inspect a sample message](https://alokramtekeportfolio.vercel.app/demos/aegis/)

Aegis checks suspicious messages on the device. Try the bank alert to see which phrases trigger warnings, what to verify and where to stop before sharing personal details.

**Detection limits.** In [offline tests](PAGE-EVALUATION.md) Aegis flagged 65.64% of phishing pages with saved HTML and 41.73% in a separate unseen URL-only sample. False positive rates were 0.137% and 3.256% respectively. These samples differ. An inconclusive result is no assurance of safety.

## Run locally

After building the app, double-click **Start Aegis.cmd** from this folder and open the [local preview](http://127.0.0.1:4175/). It serves the built files with Node.js on this computer only. Keep the terminal open while using the app. **Aegis.html** is a smaller standalone edition that opens directly in Chrome or Edge without a server. It includes the rules, QR and basic media checks, profiles and guide. The standalone file does not contain OCR or the four neural models.

## Local recovery

Keep the working folder outside cloud-synced directories. On Windows, double-click **Back up Aegis.cmd** with Python 3.11+ installed. This saves a dated ZIP of the project, installed packages, models and releases under `%USERPROFILE%\Aegis Backups` and verifies each file against its SHA-256 digest. Wait for verification before using the archive. Extract into a new folder to restore. The archive excludes Git metadata, tool caches outside the project and browser data. Make a separate copy on a second drive for protection from disk failure.

For browser data, open **History** in the same browser profile and at the same address you normally use. Export history as an unencrypted JSON file and export private trust profiles separately as an encrypted `.aegis` file. Keep the passphrase separately. **Import history** previews new summaries before merging them and preserves existing entries with the same timestamp. Import only your own exports. Encrypted profiles can be imported into an empty vault. Browser storage is separate between the full app and standalone file.

## What changed in 0.8

- In **Message**, paste text with a link, expand **Compare links with a website** and choose a reference or enter a known domain. Try `Your statement is at https://billing.example/receipt` with `shop.example`. The result highlights the difference. The comparison also covers email senders, reply addresses and embedded link destinations. Only warning categories enter saved summaries.
- Aegis checks the last URL path segment for a promised benefit paired with secrecy or a guarantee. It does this locally without opening the link. Ordinary promotions can also use this wording, so the warning calls for independent verification. The [synthetic evaluation](EVALUATION.md) now has zero misses and zero false alarms across 118 development examples. The rule was refined using this set, so the results do not measure performance on unseen links.
- In the full PC app, **Link → Inspect a certificate** compares an existing public certificate with the entered hostname on the local server. Use a file you already have. The separate check does not contact the website, check revocation or establish trust in the issuer.
- **Guard → Connection and redirect checks** in the extension is optional. It requests access to HTTP and HTTPS sites and displays available redirect counts and browser certificate information. Browser support varies.
- **Account and family → Set up authenticator** adds two-step sign-in. Keep your account key and one-time recovery key separately. Recovery requires both and turns off two-step sign-in.
- Check the words before relying on a machine transcript. On 12 human recordings, [word error rate](TRANSCRIPTION.md) rose from 19.8% to 31.4% after reducing audio quality. These figures do not measure voice authenticity.

## Getting started

- The dashboard follows the Midnight Intelligence design in the blueprint. Choose **Message**, **Email**, **Link**, **Image**, **Voice**, **Video** or **Identity** directly. Open **Checks ready** to see coverage and offline availability. Open **On-device analysis** for the privacy notice.
- Check a claimed organization with the optional reference directory. It compares registered domains locally. Email checks also flag conflicting sender fields and reported failures in pasted Authentication-Results. Pasted headers cannot establish identity. See [reference sources](BLUEPRINT.md).
- Under a result, expand **What was checked and what remains uncertain**. **Already acted?** opens a relevant recovery checklist. Confirm what happened and choose your reporting region before exporting. The default is India. Region and progress clear on close.
- In **Guard → Warning list updates** on the full loopback app, review dates and counts before applying public lists. Scheduled retrieval is off by default. Choose daily or opt into six-hour checks. It runs while the app is open. New data is never applied automatically. Restore the bundled snapshot from the same panel. Reload other tabs. The standalone page, native builds and extension retain their bundled lists.
- With automatic warnings enabled, Guard can flag a risky starting address even after a server redirect. The popup distinguishes it from the final website. Review video and voice at selectable speeds. The video checker locates the largest sampled visual transition without assigning fraud points.
- Private trust profiles summarize your own verified requests, payment indicators and list matches for each nickname. The summaries remain in the unlocked vault and never assign a score to a person.

## Additional features

- **Email** can compare the sender and reply address to a known domain and highlight changed payment instructions. **Message** recognizes a small set of additional Bengali, Marathi, Gujarati, Tamil and Telugu patterns. See [evaluation](EVALUATION.md) for per-group limitations.
- **Link → Check saved page content** accepts HTML you already have for the entered address. Remove private data first. Editing the address clears the attachment. The app never opens a submitted site. Do not visit a suspicious link to get its source.
- For a site you have already opened, **Guard → Inspect page content and forms → Check this page once** checks the current top-level page in an isolated browser context. It returns a separate finding and leaves address and form warnings visible. This uses optional scripting permission.
- **Guard** can inspect supported top-level sign-in and payment forms for insecure transport, different origins and submission through the address. Open the extension, expand **Inspect page content and forms**, then select **Inspect forms once**. Automatic checks still read only addresses. This cannot inspect a site's certificate chain or predict script behavior.
- **Deeper media analysis** checks embedded Content Credentials on supported files. The results distinguish missing, invalid and valid credentials. Signer trust and live revocation checks remain off. Audio duration discrepancies can also appear for video. Neither check changes the fraud level.
- **Account and family** now includes personal account export, key replacement and work circles. To replace a key, save the new one privately before confirming. This revokes the old key on the server and re-encrypts the saved server copy. Other browsers retain their existing local data. Exports are readable JSON. A family or work circle can hold eight members. Work circles can also accept optional incident categories and show totals to the organizer starting at three contributions per category.
- **Safety guide → Start exercise** has five practice decisions and optional local results. [Validation notes](VALIDATION.md) explain use in a staff session or supervised pilot.

## Accounts and family

- Open **Account and family** from the header of the full app. Choose **New account**, put the 64-character key in your password manager and confirm. Until two-step sign-in is enabled, this key alone grants account access. A lost account key cannot be reset. Continue without an account for all checks.
- Select **Review sync** to compare saved summary counts. Confirm to merge encrypted server history with this browser. On this installation you can use another browser on the same PC at the same address. Remote access is off. Deleting in one place leaves the other copies intact. Clear the server copy and every local copy to prevent a later merge from restoring a deleted summary.
- **Family circle** supports eight accounts on one server. Invite one person at a time with a single-use code valid for 15 minutes. Refresh to see reminders. Members can withdraw reminders and leave. Organizers can remove members or close the group. Share only invitation codes. Keep account keys private.
- **Report a scam pattern** lets you choose a channel and a category for operator review. Reports are voluntary, linked to your account and replaceable. You can withdraw yours. The server hides expired reports after 30 days. The operator can read the database. No one is publicly named or scored.
- The browser keeps private trust profiles separate. Project backups exclude the account database, credentials and browser storage. See [operations and recovery](OPERATIONS.md) for account backups, the optional server ZIP, Android signing and provider setup. Billing is disabled here.
- See the [speech evaluation](SPEECH-EVALUATION.md). The detector flagged two human recordings in twelve. Treat all voice results as experimental.

## Media and history

- **Voice or Video → Transcribe English** generates an editable transcript from a selected file. The full app and Android test build use an on-device English model. For the web app, the first run needs access to the local server or the offline pack. The standalone file and iOS source bundle accept manually entered text.
- Use **Review recording** to compare the words with your clip. Correct errors and remove private details before selecting **Run check**. Discard transcript drops the generated words and preserves your separate context. Changing the file clears the transcript. The file, playback and transcript are cleared from the form when the check succeeds. Neither a summary nor a private profile includes the transcript.
- Clips must contain decodable audio and last one second to five minutes, up to 40 MB. The Android share action has a separate 8 MB limit. Noise, overlapping voices, languages other than English and unusual names reduce accuracy. The model can miss words even in clean speech. Synthetic speech analysis runs separately from transcription and skips quiet or nearly pure-tone samples.
- **Recent checks** opens the last three explicitly saved summaries. It starts collapsed. **History** filters by check type and risk level. Export and Delete all apply to the whole history.
- The new offline pack is about 386 MB. After an upgrade, open Guard to check its status and prepare the updated files before going offline.

## Other features

- **Domain review** shows registered domains for original links, embedded destinations and email headers. The review is temporary. No submitted URL is visited. A missing list match still calls for independent verification.
- **Guard → Prepare offline checks** saves about 386 MB of verified files in this browser for deeper checks without the server. Keep the app open during setup. Pause and resume if needed. Removing offline files preserves profiles and history. Browser storage may be evicted. The standalone edition has no model pack.
- **Update warning lists.cmd** in the full Windows project fetches public lists only when you select U. It archives the previous list under `%USERPROFILE%\Aegis Backups\Warning lists`, then tests and rebuilds the web app, standalone file, Guard and iOS source bundle. Select R to restore the previous lists without a download. A failed rebuild attempts automatic rollback. Reload Aegis and any unpacked extension after updates. The Android test APK requires a separate build.
- **Family advice** can be copied or downloaded as plain text. The Emergency checklist has an optional preview and text export that includes the incident category and progress. Keep that file private. Temporary progress clears on close.

## Try the features

1. Select a built-in example and choose **Run check**. The input disappears after analysis. Save summary keeps categories in this browser. See [data handling](SECURITY.md) before using personal material.
2. Choose **Image**, **Voice** or **Video**. Add context or a transcript for scam-language checks. Turn on deeper analysis to use the on-device models in the full version. On first use the app loads static runtime and model files from its own origin. The submitted content stays on your device.
3. Choose **Identity** and compare the sender against an independently known domain or paste a conversation excerpt. A matching domain alone cannot authenticate a sender.
4. After a check, select **Add to private trust profile**. Use a nickname and record only verification you performed yourself. Keep your passphrase private. Encrypted backups can be imported into an empty vault on another device. The simple saved summaries and the encrypted profiles have separate delete controls.
5. **Emergency help** offers temporary checklists. **Family advice** previews the protective steps you can share, omitting the submitted material. **Flag result** creates a local feedback file. No automatic reporting or subscription is configured.

## Installable builds

| Artifact | Use |
| --- | --- |
| `release/Guard/` or `release/Aegis-Guard.zip` | Chrome and Edge extension. Extract first if using the ZIP. Open Manage extensions, enable Developer mode, click Load unpacked and select the folder containing manifest.json. Pin Guard. Enable automatic checks only if you want navigation and notification access. |
| `release/Aegis-test.apk` | Android 9+ test package with local model files, file selection and Share integration. It uses a disposable signing key. Verify on a test device before relying on it. New builds may require uninstalling the old test app, which erases app data. Back up profiles first. |
| `release/Aegis-iOS-source.zip` | Swift app, Share extension and bundled offline checker. Follow the included README on macOS. This is source code only. |
| `release/Aegis-server.zip` | Extract to a new directory, then run `node scripts/serve.mjs` with Node 24. Includes the full web build, models and optional server. No npm installation is needed. |
| `dist/` | Static PWA build. Installation and sharing depend on platform support. The preview address is accessible only on this computer. Production mobile web use requires a controlled HTTPS origin. |

Guard checks new top-level addresses after navigation. It does not stop a page from opening. The Android notification option uses selected rules for Google Messages, WhatsApp and Telegram previews. It starts off and requires explicit Android permissions. To disconnect, turn the feature off and revoke notification access in Android settings. No unrestricted phone or call monitoring is included.

## Development and maintenance

Node.js 24 and Chrome are used for the web build. On a fresh checkout, run `npm ci`, `npm run models` and `npm run build`. For just the web app, run `npm run build:web` after installation. This checks the pinned model files, downloads missing or mismatched ones, and prepares the browser runtime. Both build and tests use installed Chrome. The full local folder already includes downloaded model files and generated releases. Use Node 24 for the updater.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite for development |
| `npm start` | Serve the built app and account API on this PC |
| `npm run test:accounts` | Verify SQLite operations, API restrictions, simulated billing, encrypted sync, circles, reports and account deletion in isolated browsers |
| `npm run review:patterns` | Show only category and channel totals with at least five active reports on this server |
| `npm run package:server` | Package and smoke-test the server after a successful web build using Python 3.11+ |
| `npm run test:certificate` | Verify local certificate checks, file clearing and request contents against the running server |
| `npm run evaluate:words` | Rebuild the word error report using the running server and the speech evaluation cache |
| `npm run test:blueprint` | Verify dashboard, regional recovery, identity, privacy and snapshot rollback in a clean test browser |
| `npm run test:usability` | Test business email, practice consent and [automated accessibility](ACCESSIBILITY.md) in Chrome |
| `npm run test:contrast` | Sample the rendered backgrounds of text flagged for manual contrast review across five screens in both themes |
| `npm run test:provenance` | Verify the original and altered SDK fixture. See [setup](VALIDATION.md). |
| `npm run release:sign` and `npm run release:verify -- FINGERPRINT` | Create or verify a signed release inventory after building all packages. Keep the trusted fingerprint separately. |
| `npm run evaluate:speech` | Run the matched speech experiment after preparing samples with `scripts/prepare-speech.ps1` on Windows with Python, PyArrow, SAPI and the preview running. Preparation downloads the pinned public sample set. |
| `npm test` | Run rule, signal, safety and updater tests |
| `npm run evaluate` | Rebuild [the synthetic baseline](EVALUATION.md) |
| `npm run test:browser` | Verify the standalone browser flow, storage and feedback |
| `npm run test:guard` | Check the extension with a fresh Chrome for Testing profile. The tests expect chrome-win64/chrome.exe under the local build cache. The automatic test grants permissions only in an isolated test copy. |
| `npm run test:speech`, `npm run test:media` and `npm run test:pwa` | Exercise the full version against a preview running at 127.0.0.1 port 4175 |
| `npm run refresh-feed` | Update two dated warning-list snapshots. Rebuild all desired outputs after refreshing. |
| `npm run models` | Retrieve pinned ONNX weights and vocabulary if missing or mismatched |
| `node scripts/android-tools.mjs` then `npm run android` | Download Maven build tools and build a signed local test APK from dist on Windows with Java 17 |
| `node scripts/verify-source.mjs` and `npm audit` | Check common credential patterns and known dependency advisories |

Android build files and the test browser use `%USERPROFILE%\AppData\Local\Aegis\build-cache` outside OneDrive. Set `AEGIS_BUILD_CACHE` to use another local directory.

The merged snapshots expire seven days after the older source timestamp. Review updates in Guard or run the manual project updater before expiry and retain the previous reviewed build for rollback. The browser does not send submitted URLs to reputation services. When the list expires, address heuristics continue with an explicit coverage warning.

See [the blueprint tracker](BLUEPRINT.md), [security and response plan](SECURITY.md), [model notices](MODEL-NOTICES.md) and [evaluation](EVALUATION.md) for exclusions and validation status. Guidance references include [FTC recovery steps](https://consumer.ftc.gov/articles/what-do-if-you-were-scammed), [NPCI fraud awareness](https://www.npci.org.in/fraud-awareness), [India’s cybercrime reporting portal](https://cybercrime.gov.in/) and [CBI guidance on digital arrest scams](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2280197&lang=2&reg=48). Also see the FTC guides to [task scams](https://consumer.ftc.gov/consumer-alerts/2025/08/how-spot-avoid-task-scams) and [phishing](https://consumer.ftc.gov/articles/how-recognize-avoid-phishing-scams).
