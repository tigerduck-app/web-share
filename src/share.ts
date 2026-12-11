// What a share link asks for, and the links that open it: pure functions, so the tests read them
// without a browser. The page's own wiring is in app.ts.

export const APP_STORE_URL = 'https://apps.apple.com/app/id6761084888';
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=org.ntust.app.tigerduck';
export const F_DROID_URL = 'https://f-droid.org/packages/org.ntust.app.tigerduck.fdroid';

export const PLAY_PACKAGE = 'org.ntust.app.tigerduck';
export const F_DROID_PACKAGE = 'org.ntust.app.tigerduck.fdroid';

export type Share =
  | { kind: 'classtable'; rest: string }
  | { kind: 'penpal'; rest: string; code: string }
  | { kind: 'newer'; rest: string }
  | { kind: 'none' };
export type Platform = 'ios' | 'android' | 'desktop';

/** Where the page asks who a pairing code is from (tigerduck-backend docs/api-v4.md). */
export const INVITER_URL = 'https://api.tigerduck.app/v4/pen-pals/codes/inviter';
const PAIRING_CODE = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const LONGEST_NAME = 64;

export type Inviter = { name: string; studentId: string };

/**
 * The inviter in [answer], the backend's reply to a live code, as one line of plain text each;
 * null for anything else, so the page never shows what it did not expect.
 */
export function readInviter(answer: unknown): Inviter | null {
  const student = (answer as { student?: { name?: unknown; student_id?: unknown } } | null)?.student;
  if (typeof student?.student_id !== 'string' || !/^[0-9A-Za-z]{1,16}$/.test(student.student_id)) return null;
  const name = typeof student.name === 'string'
    ? student.name.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim()
    : '';
  return { name: [...name].slice(0, LONGEST_NAME).join(''), studentId: student.student_id };
}

/**
 * What the backend's reply to a pairing code tells the page: the inviter, `gone` for a code it no
 * longer knows, or null for every other reply, after which the page keeps its buttons.
 */
export function inviterOutcome(status: number, body: unknown): Inviter | 'gone' | null {
  if (status === 200) return readInviter(body);
  if (status === 404 && (body as { error?: unknown } | null)?.error === 'code_not_found') return 'gone';
  return null;
}
export type Language = 'zh' | 'en';

/**
 * What [pathname], a path on share.tigerduck.app, shares: `HTTPS://SHARE.TIGERDUCK.APP/<TYPE>/<content>`,
 * the rule both apps follow. A type is letters or digits, then `/`, read in any letter case.
 *
 * - `classtable`: a class table's share code, with `rest` the path after the host;
 * - `penpal`: a pen pal pairing code, 26 characters of the backend's alphabet, in upper case;
 * - `newer`: a type a newer app writes, which this page and the installed app may not know;
 * - `none`: no type, so nothing to share.
 */
export function readPath(pathname: string): Share {
  const rest = pathname.startsWith('/') ? pathname.slice(1) : pathname;
  const slash = rest.indexOf('/');
  const type = slash > 0 ? rest.slice(0, slash).toUpperCase() : '';
  if (!/^[A-Z0-9]+$/.test(type)) return { kind: 'none' };
  if (type === 'CLASSTABLE') return { kind: 'classtable', rest };
  if (type === 'PENPAL') {
    const code = rest.slice(slash + 1).toUpperCase();
    return PAIRING_CODE.test(code) ? { kind: 'penpal', rest, code } : { kind: 'none' };
  }
  return { kind: 'newer', rest };
}

/**
 * The device the page is on. iPadOS Safari reports a Mac by default, so a Mac with a touch screen
 * counts as one: no Mac has one.
 */
export function platformOf(userAgent: string, maxTouchPoints: number): Platform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  if (/Macintosh/.test(userAgent) && maxTouchPoints > 1) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  return 'desktop';
}

/**
 * An app's own browser, which often opens neither an App Link, a Universal Link nor an intent:
 * LINE's can be told to hand the page to the phone's browser; the others cannot.
 */
export function inAppBrowserOf(userAgent: string): 'line' | 'other' | null {
  if (/\bLine\//i.test(userAgent)) return 'line';
  if (/Instagram|FBAN|FBAV|FB_IAB|Messenger/i.test(userAgent)) return 'other';
  return null;
}

/** The address LINE opens in the phone's browser; null when the page is there already. */
export function lineExternalUrl(href: string): string | null {
  const url = new URL(href);
  if (url.searchParams.has('openExternalBrowser')) return null;
  url.searchParams.set('openExternalBrowser', '1');
  return url.toString();
}

/**
 * The app's own scheme for [rest]: `tigerduck://share/<rest>` stands for this host's `<rest>`.
 * The iPhone's button only: Android's is [androidIntentLink].
 */
export function appSchemeLink(rest: string): string {
  return `tigerduck://share/${rest}`;
}

/**
 * Android's link for [rest]: an intent that hands [packageName] the share link itself,
 * `https://share.tigerduck.app/<rest>`, on the host the app's manifest claims whole. Naming the
 * package means Android delivers the intent to that app alone, never to a browser or another app
 * that opens https links, and without the domain verified, so an APK from the GitHub Release opens
 * too. Chrome goes to [fallback], the app's store page, when the app is not installed.
 *
 * https, not the tigerduck scheme: up to Android 12, the system log prints a custom scheme's URI
 * in full but an https URI's path redacted, so its record of the launch does not show a pen pal
 * pairing code. Android 13 and later redact every scheme's path. (Chrome's opt-in External
 * Navigation Debug Logs flag still logs this whole link.)
 */
export function androidIntentLink(rest: string, packageName: string, fallback: string): string {
  return `intent://share.tigerduck.app/${rest}#Intent;scheme=https;package=${packageName};` +
    `S.browser_fallback_url=${encodeURIComponent(fallback)};end`;
}

/** Traditional Chinese for any Chinese, English for everything else: the site's two languages. */
export function languageOf(languages: readonly string[]): Language {
  return languages.some((tag) => /^zh\b/i.test(tag)) ? 'zh' : 'en';
}
