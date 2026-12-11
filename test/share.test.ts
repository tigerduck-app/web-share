import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  F_DROID_PACKAGE, GOOGLE_PLAY_URL, PLAY_PACKAGE,
  androidIntentLink, appSchemeLink, inAppBrowserOf, inviterOutcome, languageOf, lineExternalUrl, platformOf, readInviter, readPath,
} from '../src/share.ts';

// The apps' test code (tigerduck-app-android ClassTableShareCodeTest); the page reads its path only.
const CODE_PATH = '/CLASSTABLE/1.B00015999.202610131405.1151.OMHDMNBQGQYDAMGUOGDLFDDULROWCYV6RYYFMACMBQAA.JY2E2OA';

test('a class table path is read in any letter case', () => {
  assert.deepEqual(readPath(CODE_PATH), { kind: 'classtable', rest: CODE_PATH.slice(1) });
  assert.equal(readPath(CODE_PATH.toLowerCase()).kind, 'classtable');
});

test('another type is a newer app’s, and a path with no type shares nothing', () => {
  for (const path of ['/FRIEND/1.B00015999', '/T2/']) assert.equal(readPath(path).kind, 'newer', path);
  for (const path of ['/', '', '/CLASSTABLE', '/FRIEND', '//1.B00015999', '/FRI-END/1']) {
    assert.equal(readPath(path).kind, 'none', path);
  }
});

test('a pen pal path gives its code in upper case, and a code of another shape shares nothing', () => {
  const code = '7K2M9XQ4T8RWN6C3HVPJ5YDA0B';
  assert.deepEqual(readPath(`/PENPAL/${code}`), { kind: 'penpal', rest: `PENPAL/${code}`, code });
  assert.deepEqual(readPath(`/penpal/${code.toLowerCase()}`), { kind: 'penpal', rest: `penpal/${code.toLowerCase()}`, code });
  for (const path of ['/PENPAL/', `/PENPAL/${code}X`, `/PENPAL/${code.slice(1)}`, `/PENPAL/${code.slice(1)}I`, `/PENPAL/${code}/more`]) {
    assert.equal(readPath(path).kind, 'none', path);
  }
});

test('the inviter is read only from the answer the backend gives a live code', () => {
  assert.deepEqual(
    readInviter({ student: { student_id: 'B11312345', name: '王小明' } }), { name: '王小明', studentId: 'B11312345' },
  );
  assert.deepEqual(readInviter({ student: { student_id: 'B11312345', name: null } }), { name: '', studentId: 'B11312345' });
  assert.equal(readInviter({ student: { student_id: 'B11312345', name: ' Wang\n Ming ' } })?.name, 'Wang Ming');
  assert.equal(readInviter({ student: { student_id: 'B11312345', name: 'x'.repeat(200) } })?.name.length, 64);
  for (const answer of [null, 'text', {}, { student: null }, { student: { name: '王小明' } }, { student: { student_id: 'B1 <b>' } }]) {
    assert.equal(readInviter(answer), null);
  }
});

test('a name keeps no character that could reorder or hide the text after it', () => {
  assert.equal(readInviter({ student: { student_id: 'B11312345', name: 'Wang\u202E Ming\u200B' } })?.name, 'Wang Ming');
  assert.equal(readInviter({ student: { student_id: 'B11312345', name: '😀'.repeat(70) } })?.name, '😀'.repeat(64));
});

test('only the backend’s own answer for an unknown code ends the invitation', () => {
  const student = { student: { student_id: 'B11312345', name: '王小明' } };
  assert.deepEqual(inviterOutcome(200, student), { name: '王小明', studentId: 'B11312345' });
  assert.equal(inviterOutcome(404, { error: 'code_not_found', message: 'No such pairing code.' }), 'gone');
  for (const [status, body] of [[404, null], [404, { detail: 'Not Found' }], [429, { error: 'too_many_pen_pal_codes' }], [500, null], [200, {}], [200, null]] as const) {
    assert.equal(inviterOutcome(status, body), null, String(status));
  }
});

test('an iPad that reports a Mac counts as iOS, and a Mac does not', () => {
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
  assert.equal(platformOf(mac, 5), 'ios');
  assert.equal(platformOf(mac, 0), 'desktop');
  assert.equal(platformOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5), 'ios');
  assert.equal(platformOf('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5), 'android');
  assert.equal(platformOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0), 'desktop');
});

test('LINE is sent to the phone’s browser once, and other in-app browsers are told apart', () => {
  assert.equal(inAppBrowserOf('Mozilla/5.0 (iPhone) Safari Line/14.12.0'), 'line');
  assert.equal(inAppBrowserOf('Mozilla/5.0 (Linux; Android 15) Instagram 350.0'), 'other');
  assert.equal(inAppBrowserOf('Mozilla/5.0 (Linux; Android 15) Chrome/130.0 Mobile'), null);

  const external = lineExternalUrl(`https://share.tigerduck.app${CODE_PATH}`);
  assert.equal(external, `https://share.tigerduck.app${CODE_PATH}?openExternalBrowser=1`);
  assert.equal(lineExternalUrl(external), null);
});

test('the Android link hands the named package the share link itself, on https', () => {
  // Up to Android 12, the system log prints a custom scheme's URI in full but an https URI's path
  // redacted, so its record of the launch does not show a pairing code.
  for (const rest of [CODE_PATH.slice(1), 'PENPAL/7K2M9XQ4T8RWN6C3HVPJ5YDA0B']) {
    assert.equal(
      androidIntentLink(rest, PLAY_PACKAGE, GOOGLE_PLAY_URL),
      `intent://share.tigerduck.app/${rest}#Intent;scheme=https;package=org.ntust.app.tigerduck;` +
        `S.browser_fallback_url=${encodeURIComponent(GOOGLE_PLAY_URL)};end`,
      rest,
    );
  }
  const rest = CODE_PATH.slice(1);
  assert.match(androidIntentLink(rest, F_DROID_PACKAGE, 'https://f-droid.org/'), /;package=org\.ntust\.app\.tigerduck\.fdroid;/);
});

test('the iPhone’s button keeps the app’s own scheme', () => {
  assert.equal(appSchemeLink(CODE_PATH.slice(1)), `tigerduck://share${CODE_PATH}`);
});

test('any Chinese reads Traditional Chinese, everything else English', () => {
  assert.equal(languageOf(['zh-TW']), 'zh');
  assert.equal(languageOf(['ja', 'zh-Hans-CN']), 'zh');
  assert.equal(languageOf(['en-US', 'fr']), 'en');
  assert.equal(languageOf([]), 'en');
});
