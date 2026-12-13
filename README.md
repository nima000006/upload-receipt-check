# Upload Receipt Check | آزمایشگاه رسید آپلود

A Persian RTL React/TypeScript demo that distinguishes “the browser got a response” from “the server registered the attachment.” No real files, services, or accounts are involved.

## Run locally

Requires Node.js 22.18+ and npm. From this folder, run:

```sh
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:4779/** (use this exact host, not localhost). The server binds to loopback only. No database or credentials are needed. The separately delivered ZIP includes a production build; the GitHub repository does not track generated build output.

## Try

1. Choose **قطع پس از ثبت** and select **ارسال فایل نمونه**. The browser reports that status is unknown; no receipt or count is guessed.
2. Reload the same tab, or use **استعلام رسید**. The original request ID finds a receipt and the count stays at **۱**. Repeating lookup returns the same receipt without another registration.
3. Choose **قطع پیش از ثبت**. A new send again starts unknown. In a fresh browser session, lookup shows **۰** and no receipt. Select **تلاش دوباره با همین شناسه**: the saved request ID remains the same, and the API registers one receipt.
4. Choose **ارسال عادی** for the standard successful path. Each explicitly new upload uses a new ID, so counts accumulate within that tab until the Node process exits.

The API deliberately destroys the HTTP connection in the two fault modes. In after-commit mode it destroys the socket after creating the record but before sending response headers. This uses synthetic request metadata, not multipart file transport. The browser saves only two random IDs in sessionStorage; no file data. The Node process stores bounded in-memory metadata indexed by session and request ID, so a process restart loses receipts. Reusing an ID with a different fixture returns HTTP 409. This is a demo, not a production uploader: production needs durable atomic idempotency, application-level auth and authorization, and upload validation.

## Tests

```sh
npx playwright install chromium --only-shell
npm test
```

Playwright tests the actual browser/network failure, post-refresh receipt recovery, missing-receipt retry, request validation, and 320 px RTL keyboard operation. An existing Playwright-compatible Chromium binary is optional via `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

To generate **Upload-Receipt-Check-Preview.html**, run `npm run build` then `node scripts/preview.mjs`. The output is a no-install, offline UI simulation with a mock backend in the tab; it does not demonstrate a real network drop. Use the local Node version to verify transport behavior.
