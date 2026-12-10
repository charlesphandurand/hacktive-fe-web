import { z } from 'zod'

/** Mirrors adminLoginSchema / customerLoginSchema in hacktive-be-core/src/auth/auth.model.ts */
export const adminLoginSchema = z.object({
  username: z.string().trim().min(3, 'Username minimal 3 karakter').max(50),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(128),
})

export const customerLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid').max(100),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(128),
})

export type AdminLoginInput = z.infer<typeof adminLoginSchema>
export type CustomerLoginInput = z.infer<typeof customerLoginSchema>
