// Run: node src/lib/pagination.selfcheck.ts
import assert from 'node:assert/strict'
import { pageWindow } from './pagination.ts'

assert.deepEqual(pageWindow(1, 1), [1])
assert.deepEqual(pageWindow(3, 5), [1, 2, 3, 4, 5])
assert.deepEqual(pageWindow(1, 29), [1, 2, 3, 4, 5, null, 29])
assert.deepEqual(pageWindow(4, 29), [1, 2, 3, 4, 5, null, 29])
assert.deepEqual(pageWindow(5, 29), [1, null, 4, 5, 6, null, 29])
assert.deepEqual(pageWindow(26, 29), [1, null, 25, 26, 27, 28, 29])
assert.deepEqual(pageWindow(29, 29), [1, null, 25, 26, 27, 28, 29])
// phone: 5 slots
assert.deepEqual(pageWindow(1, 10, 5), [1, 2, 3, null, 10])
assert.deepEqual(pageWindow(5, 10, 5), [1, null, 5, null, 10])
assert.deepEqual(pageWindow(10, 10, 5), [1, null, 8, 9, 10])
// fixed length = arrows never move
for (const slots of [5, 7]) for (let p = 1; p <= 40; p++) assert.equal(pageWindow(p, 40, slots).length, slots)
console.log('pagination self-check OK')
