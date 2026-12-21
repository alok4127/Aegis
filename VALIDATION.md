# Aegis 0.8 validation and release decision

**Current status — local evaluation.** The original blueprint makes wider distribution contingent on evidence. No public launch, participant interviews, payment activation, store submission or independent audit has taken place.

## Name and operating scope

A preliminary search found [Aegis Authenticator on Google Play](https://play.google.com/store/apps/details?id=com.beemdevelopment.aegis), [Aegis Security & Device Care on the App Store](https://apps.apple.com/us/app/aegis-security-device-care/id6764043540) and [an existing business at aegis.com](https://aegis.com/). These overlaps make name confusion plausible. The local working name stays provisional. A formal trademark search, company-name review, store, social handle and domain clearance in the intended markets remain open. No domain or handle was reserved.

The [Indian Ministry of Home Affairs](https://www.mha.gov.in/MHA1/Par2017/pdfs/par2026-pdfs/LS17032026/4118.pdf#page=3) describes reporting through the national cybercrime portal and 1930. Recheck the guidance before distribution. Aegis offers guidance and does not file a report.

## Reproduce development checks

1. Use the full source folder, Node 24, Chrome and Python 3.11+. Run `npm run build` and `npm start`. Use a separate terminal in the same directory for the following checks. Extension tests also require Chrome for Testing in the local build cache.
2. Run `npm test`, `npm run test:accounts`, `npm run test:browser`, `npm run test:guard`, `npm run test:pwa`, `npm run test:speech`, `npm run test:media` `npm run test:certificate`, `npm run test:blueprint` and `npm run test:usability`. Keep test accounts in the isolated test environment.
3. Run `npm run evaluate`. Review the error list and the frequency of uncertain outcomes, including benign inputs. The 118 examples were visible during development. Four examples per additional regional language establish only minimal regression coverage.
4. For `npm run test:provenance`, put the [SDK C.jpg fixture](https://raw.githubusercontent.com/contentauth/c2pa-rs/main/sdk/tests/fixtures/C.jpg) in the external build cache as `c2pa-06-C.jpg`. Its SHA-256 must be `a2d14755db55de67a47c04090340d8266e892367be4104a45626d7a6fa6e9ffd`. The test verifies the original, changes one byte in memory, then verifies that the altered file fails. No media leaves the browser for verification. This test addresses integrity only.
5. Review [speech](SPEECH-EVALUATION.md), [accessibility](ACCESSIBILITY.md) and [risk assessment](SECURITY.md). Repeat dependency and source checks with `npm audit` and `node scripts/verify-source.mjs`. Run `npm run test:contrast` to sample text against rendered backgrounds in both themes when the scanner cannot determine contrast automatically. The spot checks do not cover every state or pixel. The accessibility scan cannot measure screen-reader usability, manual focus order or participant comprehension.

## Opt-in pilot protocol

Obtain consent before a session. Describe the purpose, the optional file, the intended reviewer and deletion date, and give each participant a way to withdraw. Use invented examples. Participants can stop without submitting any results. Do not ask for access to a real inbox, credentials, bank details or private media.

1. Ask what usually makes a request feel suspicious and how the participant verifies a payment. Invite a description of the process without names or identifying details.
2. Have them check an ordinary message and the built-in delivery example. Ask them to point out the reason for each result. Ask what a missing warning means.
3. Ask them to handle a new payment destination, compare a sender with a supplied reference domain and locate the Emergency steps for a compromised account. Observe whether they choose an independent contact.
4. Let them use **Safety guide → Start exercise**. Collect the optional exported file only with separate permission. The local practice summary tool is described in [operations](OPERATIONS.md). Record refusals as missing data. Use a non-identifying withdrawal code kept outside the app if files are retained.
5. Ask them to delete a saved example and explain which copies remain. Verify local history, server sync and separate exports. Ask whether any warning created unwarranted confidence or alarm.

## Evidence required for a wider release

- Stop for accidental disclosure, silent data loss, unauthorized group access or a misleading assurance. Investigate, retest and document the result before continuing.
- Evaluate independently labelled messages and media with reuse permission. Separate speakers, source images and generators across development and test sets. Include cropped, compressed, edited and dubbed media, benign synthetic clips and language variation. Report misses, false alarms, uncertain cases, sample counts and model limitations.
- Test real Android and iOS devices, offline startup, power use, file sharing, export, emergency navigation, Android permission revocation, VoiceOver, TalkBack, keyboard navigation, zoom and assistive technology. The iOS source archive still requires a Mac.
- Arrange independent security testing, data licensing and retention reviews, support and disclosure ownership, provider test transactions and release credentials. Record remediation and approval. Reconfirm name availability before any public distribution.

## GitHub Actions

Aegis CI runs on pushes, pull requests and manual dispatch. It runs the Node 24 tests, compares the evaluation with the committed report, scans source for credential patterns and fails the npm audit on high or critical findings. The browser job verifies model checksums even on cache hits, builds the app, smoke-tests the server package and runs the browser suites with temporary account data. Guard uses Playwright's Chromium via `AEGIS_TEST_CHROME`. The local Chrome for Testing path remains the default.

The workflow does not publish packages, sign releases or deploy the app. Native device and manual accessibility checks remain separate.
