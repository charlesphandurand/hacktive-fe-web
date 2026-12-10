// Run: node src/lib/pagination.selfcheck.ts
import assert from 'node:assert/strict'
import { pageWindow } from './pagination.ts'

assert.deepEqual(pageWindow(1, 1), [1])
assert.deepEqual(pageWindow(1, 5), [1, 2, null, 5])
assert.deepEqual(pageWindow(3, 5), [1, 2, 3, 4, 5])
assert.deepEqual(pageWindow(5, 29), [1, null, 4, 5, 6, null, 29])
assert.deepEqual(pageWindow(29, 29), [1, null, 28, 29])
console.log('pagination self-check OK')
