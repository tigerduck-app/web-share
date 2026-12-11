# TigerDuck share links

[![Version](https://img.shields.io/badge/Version-v1.0.0-00BB00?style=for-the-badge)](https://github.com/tigerduck-app/web-share/releases/tag/v1.0.0)

The page behind `https://share.tigerduck.app/<TYPE>/<content>`, the links TigerDuck's share QR codes hold. A class table's type is `CLASSTABLE`, a pen pal invitation's `PENPAL`.

## How a link opens

- **With TigerDuck installed**, the phone opens the app directly: Android App Links and iOS Universal Links claim the whole host, and this page never loads. That needs the two association files below.
- **Otherwise the browser loads this page**, which shows what is shared and the ways in:
  - **Android:** an "Open in TigerDuck" button. It is an `intent:` link that names the Play package, plus one for the F-Droid package, and hands the app this page's own address, `https://share.tigerduck.app/<rest>`. Naming the package means Android delivers the intent to TigerDuck alone, never to a browser or another app. The scheme is https, not `tigerduck`, because up to Android 12 the system log prints a custom scheme's URI in full but redacts an https URI's path; Android 13 and later redact both. Chrome goes to the store when the app is not installed.
  - **iPhone and iPad:** the Smart App Banner. Its Open always goes to TigerDuck, and `app-argument` hands it this page's address. There is also a `tigerduck://share/<rest>` button.
  - **Computers:** a QR code of the link for a phone to scan, and the stores.
- **Without the app:** the store buttons, and the page asks the user to come back after installing and tap Open again. The code is never put in a store URL, the clipboard or an install referrer.
- **LINE's in-app browser** opens neither kind of link, so the page sends itself to the phone's browser with `?openExternalBrowser=1`. Other in-app browsers get a note instead.

`tigerduck://share/<rest>` stands for `https://share.tigerduck.app/<rest>` in both apps.

A class table code (`CLASSTABLE/`) is decoded in the browser by `src/classtable.ts`. It uses the packed layout both apps agreed (tigerduck-app#612), and the tests pin its shared test codes. The page shows "<student ID> 要分享課表給你" with the terms, course count and share time. A damaged code says so and offers no button. A newer version asks the user to update.

A pen pal invitation (`PENPAL/<code>`) holds a pairing code that lives ten minutes. The page asks TigerDuck's backend who it is from (`POST https://api.tigerduck.app/v4/pen-pals/codes/inviter`, tigerduck-backend `docs/api-v4.md`) and shows "<name> <student ID> 想與你一起共享課表等資訊" above the same buttons. A code the backend no longer knows shows "邀請已失效" with no button. When the backend does not answer, the buttons stay and the app tells the outcome. The QR code appears only on a screen at least 900 px wide and 600 px high in landscape, beside the text: a computer, or a tablet held sideways.

## Privacy

A class table link holds the sharer's student ID and course codes in its path. A pen pal link holds a pairing code.

- **Static assets only.** No Worker code reads a path, and observability is off in `wrangler.jsonc`, because its request logs would keep every path.
- **The whole host** sends `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`, `Cache-Control: no-store` and a strict CSP (`public/_headers`).
- **No analytics.**
- **A pen pal link's code is the one thing the page sends anywhere:** to TigerDuck's backend, in a request body, with no cookie and no referrer. The CSP allows a connection to `https://api.tigerduck.app` and nowhere else.
- **A class table's code is read in the browser only.** Link previews show generic text, and the QR code is drawn in the browser too, by `src/qr.ts`, never by a QR service.

## Layout

| Path | What |
|---|---|
| `src/app.ts`, `share.ts`, `classtable.ts`, `qr.ts`, `strings.ts`, `banner.ts` | The page's scripts, in TypeScript. `npm run build` compiles them into `public/js/`, which git ignores. `share.ts`, `classtable.ts` and `qr.ts` hold the pure functions the tests read. |
| `src/qr.ts` | QR codes, byte mode at level M. After Project Nayuki's QR Code generator library (MIT). Its tests pin it, bit for bit, to what ZXing makes of the same text. |
| `public/index.html`, `style.css` | The page. |
| `public/favicon.ico`, `favicon-*.png`, `apple-touch-icon.png`, `android-chrome-*.png`, `site.webmanifest` | The icons, from favicon.io. The card shows `icon.png`, the app's default icon. |
| `public/.well-known/apple-app-site-association` | iOS: app ID `43UV8F72V6.org.ntust.app.TigerDuck` (iPhone, iPad and Mac), all paths, case-insensitive. |
| `public/.well-known/assetlinks.json` | Android: `org.ntust.app.tigerduck` (Play App Signing key) and `org.ntust.app.tigerduck.fdroid` (the key the f-droid.org build is signed with), each also with the key the GitHub Release's APKs are signed with. |
| `public/_headers` | The headers above. The association file and `/health` are served as `application/json`. |
| `public/_redirects` | `/health/` to `/health`. |
| `scripts/health.ts` | Run by `npm run build`: writes `public/health`, which git ignores. |

## Deploy

```sh
npm ci
npm test            # tsc type-checks, then node --test runs the .ts tests directly
npm run check       # the association files, before every deploy
npx wrangler deploy # runs npm run build first; the first deploy also creates share.tigerduck.app's DNS record
```

Workers Builds (deploying from git) does not run `build` from `wrangler.jsonc`: set its Build command to `npm run build`. Without it, `/js/app.js` is missing and the page does nothing.

Node 22.18 or later runs the tests and `scripts/check.ts` without a build, so `src/` uses only TypeScript that Node can strip (`erasableSyntaxOnly`).

The association files must be live before an app version that claims the host is released. Android verifies the domain at install or update.

After deploying, check:
- `curl -s https://share.tigerduck.app/health`: the commit just deployed.
- `curl -sI https://share.tigerduck.app/.well-known/assetlinks.json` and `curl -sI https://share.tigerduck.app/.well-known/apple-app-site-association`: both must answer 200 with `application/json`.
- `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://share.tigerduck.app&relation=delegate_permission/common.handle_all_urls`
- Apple's CDN copy, which can lag behind: `https://app-site-association.cdn-apple.com/a/v1/share.tigerduck.app`

## Health and version

`/health` answers with a status and the build it serves:

```json
{"status":"ok","version":"1.0.0","commit":"<sha>","builtAt":"2026-10-23T08:54:05.663Z"}
```

- `version` is `package.json`'s.
- `commit` is `WORKERS_CI_COMMIT_SHA` under Workers Builds, and `git rev-parse HEAD` otherwise. It ends in `-dirty` when a local build has changes not committed, and is `null` outside git.
- It is a file the build writes, like everything else on the host, so no Worker code runs.
- A path that is not a file gets `index.html` with `200`, which a build without `/health` would give `/health` too. A monitor reads the JSON's `status`, not the `200` alone. `/health/` redirects to `/health` (`public/_redirects`).
