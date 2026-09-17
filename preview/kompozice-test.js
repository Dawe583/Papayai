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
function families(radius, width = 500, height = 500) {
  const radiusy = new Map();
  vm.runInNewContext(block, { z: { radius }, vw: width, vh: height, radiusy });
  return [...radiusy.keys()];
}
assert.deepEqual(families('18px'), ['18px']);
assert.deepEqual(families('0px 0px 18px 18px'), families('18px'),
  'Joined lower corners are the same radius family as standalone corners');
assert.deepEqual(families('12px 24px 0px 0px'), ['12px', '24px'],
  'Different nonzero sizes must still count separately');
assert.deepEqual(families('0px'), [], 'Square corners add no radius family');
assert.deepEqual(families('999px', 100, 44), ['pilulka'],
  'Capsule radius is still a single distinct family');
console.log('Composition radius aggregation: 5 regression cases passed.');
