import { z } from 'zod'
import { normalizeMoneyInput, toDecimal } from '../lib/money'

/** max = Oracle column cap: NUMBER(15,2) for FIXED_AMOUNT, NUMBER(8,2) for fees. */
const money = (label: string, max: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} wajib diisi`)
    .refine((v) => normalizeMoneyInput(v) !== null, `${label} harus angka ≥ 0 dengan maks. 2 desimal`)
    .transform((v) => normalizeMoneyInput(v)!)
    .refine((v) => toDecimal(v).lte(max), `${label} maksimal ${max}`)

const httpUrl = z
  .string()
  .trim()
  .max(255)
  .url('URL tidak valid')
  .refine((u) => /^https?:\/\//i.test(u), 'URL harus http atau https')

/** Returns an error message if `pattern` is not a compilable RegExp. */
export function regexError(pattern: string): string | null {
  try {
    new RegExp(pattern)
    return null
  } catch (e) {
    return e instanceof Error ? e.message : 'Regex tidak valid'
  }
}

/** Mirrors createBillerSchema in hacktive-be-core/src/billers/billers.model.ts (+ client-only regex compile check). */
export const billerFormSchema = z
  .object({
    billerCode: z
      .string()
      .trim()
      .min(3, 'Minimal 3 karakter')
      .max(30)
      .regex(/^[A-Z0-9_]+$/, 'Hanya huruf kapital, angka, atau underscore'),
    displayName: z.string().trim().min(2, 'Minimal 2 karakter').max(100),
    category: z.enum(['STREAMING', 'UTILITIES', 'SAAS', 'TELCO']),
    billingNature: z.enum(['FIXED', 'DYNAMIC']),
    fixedAmount: money('Nominal tetap', '9999999999999.99'),
    bniFee: money('Fee BNI', '999999.99'),
    merchantFee: money('Fee merchant', '999999.99'),
    regexValidator: z
      .string()
      .trim()
      .max(150)
      .refine((v) => v === '' || regexError(v) === null, 'Regex tidak dapat dikompilasi')
      .transform((v) => (v === '' ? null : v)),
    endpointUrl: httpUrl,
    logoUrl: z
      .string()
      .trim()
      .transform((v) => (v === '' ? null : v))
      .pipe(httpUrl.nullable()),
    status: z.enum(['ACTIVE', 'MAINTENANCE'], { error: 'Pilih status awal' }),
  })
  // BE: 400 FIXED_AMOUNT_REQUIRED (billers.service.ts) / BILLERS.md §5.2
  .refine((v) => v.billingNature !== 'FIXED' || toDecimal(v.fixedAmount).gt(0), { message: 'Nominal tetap wajib > 0 untuk biller Fixed', path: ['fixedAmount'] })

export type BillerFormInput = z.input<typeof billerFormSchema>
