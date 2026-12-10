// Assert-based self-check for money.ts. Run: npm test  (Node >= 22.6 strips TS types natively)
import assert from 'node:assert/strict'
import { addMoney, formatIDR, formatIDRCompact, formatPercent, normalizeMoneyInput, sumMoney } from './money.ts'

// \u00a0 = non-breaking space (amount never wraps away from "Rp")
assert.equal(formatIDR('54990.00'), 'Rp\u00a054.990,00')
assert.equal(formatIDR('54990.00', 0), 'Rp\u00a054.990')
assert.equal(formatIDR('4982315000.00', 0), 'Rp\u00a04.982.315.000')
assert.equal(formatIDR('-1500.5'), '-Rp\u00a01.500,50')
assert.equal(formatIDR(null), 'Rp\u00a00,00')
// Float trap: 0.1 + 0.2 must be exact
assert.equal(sumMoney(['0.10', '0.20']), '0.30')
assert.equal(sumMoney(['54990.00', '2500.00', '999999999999.99']), '1000000057489.99')
assert.equal(addMoney('1500.00', '1000.00'), '2500.00')
assert.equal(formatIDRCompact('4982315000.00'), 'Rp4,98 M')
assert.equal(formatIDRCompact('33920000.00'), 'Rp33,92 jt')
assert.equal(formatIDRCompact('850.00'), 'Rp850')
assert.equal(formatIDRCompact('100000.00'), 'Rp100 rb')
assert.equal(formatIDRCompact('26500000.00'), 'Rp26,5 jt')
assert.equal(normalizeMoneyInput('1.500'), '1500.00')
assert.equal(normalizeMoneyInput('39000,5'), '39000.50')
assert.equal(normalizeMoneyInput('-5'), null)
assert.equal(normalizeMoneyInput('1.2.3,456'), null)
assert.equal(formatPercent('99.10'), '99,10%')

console.log('money.ts self-check: OK')
