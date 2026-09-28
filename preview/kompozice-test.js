/* Exercise the radius aggregation used inside the browser evaluator.
   No production helper is exported only to make an in-page block testable. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, 'kompozice.js'), 'utf8');
const start = source.indexOf('        const hodnoty = new Set(');
const end = source.indexOf('\n      }\n      if (z.stin)', start);
assert(start >= 0 && end > start, 'Locate the live radius aggregation block');
const block = source.slice(start, end);
function mereni(radius, width = 500, height = 500) {
  const radiusy = new Map();
  const kruhy = new Map();
  vm.runInNewContext(block, { z: { radius }, radiusy, kruhy, vstup: { kruhOd: 100 } });
  return { rodiny: [...radiusy.keys()], tvary: [...kruhy.keys()] };
}
function families(radius, width, height) {
  return mereni(radius, width, height).rodiny;
}
assert.deepEqual(families('18px'), ['18px']);
assert.deepEqual(families('0px 0px 18px 18px'), families('18px'),
  'Joined lower corners are the same radius family as standalone corners');
assert.deepEqual(families('12px 24px 0px 0px'), ['12px', '24px'],
  'Different nonzero sizes must still count separately');
assert.deepEqual(families('0px'), [], 'Square corners add no radius family');
assert.deepEqual(families('12px', 40, 24), ['12px'],
  'A pill-shaped box must not rename the radius it already has');
assert.deepEqual(families('12px', 40, 24), families('12px', 500, 300),
  'One pixel value is one family whether or not the box is pill-shaped');
assert.deepEqual(mereni('999px', 100, 44), { rodiny: [], tvary: ['999px'] },
  'A full-round token is a shape, not a step of the radius ladder');
assert.deepEqual(mereni('50%'), { rodiny: [], tvary: ['50%'] },
  'A percentage cannot be weighed in pixels and stays out of the ladder');
assert.deepEqual(mereni('12px 999px'), { rodiny: ['12px'], tvary: ['999px'] },
  'A rounded corner and a round token on one element stay apart');
console.log('Composition radius aggregation: 9 regression cases passed.');
