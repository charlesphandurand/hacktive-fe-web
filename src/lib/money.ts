import Decimal from 'decimal.js'

/**
 * Safe IDR money helpers. Backend sends money as 2-decimal strings ("54990.00").
 * Never use native +,-,*,/ or parseFloat on money: go through Decimal.
 */
export type MoneyInput = string | number | null | undefined

const MONEY_INPUT_REGEX = /^\d+(\.\d{1,2})?$/

export function toDecimal(value: MoneyInput): Decimal {
  if (value === null || value === undefined || value === '') return new Decimal(0)
  try {
    return new Decimal(value)
  } catch {
    return new Decimal(0)
  }
}

/** Groups an integer digit string with "." (id-ID). Works on strings, so no precision loss. */
function groupThousands(intDigits: string): string {
  return intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** "54990.00" -> "Rp 54.990,00" (decimals=2) or "Rp 54.990" (decimals=0). */
export function formatIDR(value: MoneyInput, decimals: 0 | 2 = 2): string {
  const d = toDecimal(value)
  const negative = d.isNegative()
  const fixed = d.abs().toFixed(decimals, Decimal.ROUND_HALF_UP)
  const [intPart, fracPart] = fixed.split('.')
  const body = fracPart ? `${groupThousands(intPart)},${fracPart}` : groupThousands(intPart)
  return `${negative ? '-' : ''}Rp\u00a0${body}`
}

/** Compact KPI style from Figma: "Rp4,98 M", "Rp33,92 jt", "Rp850 rb". */
export function formatIDRCompact(value: MoneyInput): string {
  const d = toDecimal(value)
  const units: [Decimal, string][] = [
    [new Decimal('1e12'), ' T'],
    [new Decimal('1e9'), ' M'],
    [new Decimal('1e6'), ' jt'],
    [new Decimal('1e3'), ' rb'],
  ]
  for (const [base, suffix] of units) {
    if (d.abs().gte(base)) {
      const [i, f] = d.div(base).toFixed(2, Decimal.ROUND_HALF_UP).split('.')
      const frac = f.replace(/0+$/, '')
      return `Rp${groupThousands(i)}${frac ? `,${frac}` : ''}${suffix}`
    }
  }
  return formatIDR(d.toFixed(2), 0).replace('Rp\u00a0', 'Rp')
}

/** Sum of money strings, returned as 2-decimal string. */
export function sumMoney(values: MoneyInput[]): string {
  return values.reduce<Decimal>((acc, v) => acc.plus(toDecimal(v)), new Decimal(0)).toFixed(2)
}

export function addMoney(a: MoneyInput, b: MoneyInput): string {
  return toDecimal(a).plus(toDecimal(b)).toFixed(2)
}

/** Chart-only conversion (Recharts needs numbers). Never feed the result back into money math. */
export function moneyToChartNumber(value: MoneyInput): number {
  return toDecimal(value).toNumber()
}

/** Normalizes user input ("1.500" / "1500,5") into backend format "1500.50"; null if invalid. */
export function normalizeMoneyInput(raw: string): string | null {
  const cleaned = raw.trim().replace(/\./g, '').replace(',', '.')
  if (!MONEY_INPUT_REGEX.test(cleaned)) return null
  return new Decimal(cleaned).toFixed(2)
}

export function isValidMoneyInput(raw: string): boolean {
  return normalizeMoneyInput(raw) !== null
}

/** "12.40" -> "12,40%" */
export function formatPercent(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  return `${toDecimal(value).toFixed(2).replace('.', ',')}%`
}

export function formatNumber(value: number): string {
  return groupThousands(String(Math.trunc(value)))
}
