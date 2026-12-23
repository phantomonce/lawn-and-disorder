import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { VERSION, NOTES } from '../src/version.js';

const root = new URL('..', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');

test('the service worker, the menu and the patch notes agree on the version', () => {
  assert.equal(sw.match(/const VERSION = '([\d.]+)'/)[1], VERSION);
  assert.equal(NOTES[0].version, VERSION);
});
test('every source file is saved for offline use and updates', () => {
  for (const file of readdirSync(new URL('src', root), { recursive: true })) {
    if (file.endsWith('.js')) assert.ok(sw.includes(`'src/${file}'`), `sw.js is missing src/${file}`);
  }
});
