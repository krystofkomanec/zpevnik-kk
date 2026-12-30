# Reporting by approved friends

Anyone can save private notes. Only a browser profile or Android installation approved by the owner can submit a report through the songbook. A shared tablet shares that permission. For a new browser, a new installation or cleared site data, repeat approval.

## Pair a device

1. In library settings, open **Line feedback → Device approval for reporting → Get device code**. Send just the code to the owner in a conversation where you already know each other.
2. The owner verifies the sender and opens **GitHub Actions → Song reports → Run workflow** on `main`. Choose `approve` and paste the code. Keep the correspondence between names and codes private. Workflow inputs may be visible on GitHub.
3. Tap **Check access** on the original device. Long-press a catalog line, choose **Report on GitHub**, review the public fields and confirm. An offline submission waits until the app reconnects or reopens. Check its status in library settings.
4. To withdraw access, the owner runs the same workflow with `revoke` and the saved code. This removes pending items and receipts on the server. It cannot retract publications already in progress or delete published issues.

Approved devices also see **Suggest a song** in library settings. The public suggestion contains only the artist and title. The worker checks the shared catalog and prior suggestions, then opens an enhancement issue for review. A maintainer can add an accepted arrangement through the existing inbox. Personal arrangements never leave the device through this feature.

The code is a public-key fingerprint. Copying it does not grant access. Web Crypto signs requests with a non-exportable key kept in IndexedDB. Each submission and receipt lookup requires a valid signature and server approval. Use a current browser with a correct clock. Protect the browser profile and serve only trusted scripts on the app's origin.

Only the public comment, song ID, revision, line, type and relevant chord or display settings go into the issue data. The issue title also identifies the song and artist. Personal songs, private notes, signatures and device codes are excluded. Anyone can still open an ordinary issue in a public GitHub repository. The worker ignores those issues when checking duplicates.

## Owner setup

- Leave `SONGBOOK_REPORTS` unset until the receiver is ready. The default build only saves private feedback. The deployment requires a valid HTTPS certificate for `krystofkomanec.cz`, maintained PHP with OpenSSL, and permission to create a private `.kk-reports` directory alongside `www`. Never put queue data under the web root.
- Store a unique random 32-byte value encoded as hex in the Actions secret `SONGBOOK_QUEUE_KEY`. In a **deployment copy only**, replace `REPLACE_WITH_SHA256` with the lowercase SHA-256 digest of the exact hex string, without a newline. Upload only that copy of `report.php` to `www/zpevnik/report.php`. The host needs no GitHub credentials. Restrict write access to the repository and the PHP service.
- Run **Song reports** with `probe` on `main` while reporting is disabled. It verifies that an unsigned JSON POST returns 403 and a private authenticated `pull` succeeds over HTTPS without publishing any items. Set the Actions variable `SONGBOOK_REPORTS` to `true`, then run **Publish songbook** to distribute an enabled build. Test approval and revocation before inviting anyone. Disable the endpoint on the server to stop old clients immediately.
- **Song reports** processes the queue twice an hour or manually with `process`. The worker validates reports against the current catalog. It flags stale or malformed submissions in the receipt without publishing them. Approval verifies the sender's device, not the musical accuracy of a comment.
- Each device can submit ten new reports per hour, up to 40 across the service. Unprocessed reports expire after seven days. Acknowledgment removes the comment from the queue. Receipts expire after 14 days. The next queue operation clears expired entries.

## Checks

Run `php reporting/test.php` for isolated HTTP tests, `node --test tools/report-schema.test.cjs android/contract.test.js` for catalog and integration tests and `npx playwright test tests/reports.spec.js` for the reader. These tests use loopback or simulated responses and do not post issues.
