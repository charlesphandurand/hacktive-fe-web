// Run: node src/lib/csv.selfcheck.ts
import assert from 'node:assert/strict'
import { toCsv } from './csv.ts'

assert.equal(toCsv([['a', 1, null]]), 'a,1,')
assert.equal(toCsv([['x,y', 'say "hi"']]), '"x,y","say ""hi"""')
assert.equal(toCsv([['=SUM(A1)', '-5', -5]]), "'=SUM(A1),'-5,-5")
assert.equal(toCsv([['a'], ['b']]), 'a\r\nb')
console.log('csv self-check OK')
