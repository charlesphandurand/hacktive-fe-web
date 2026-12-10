import { z } from 'zod'

/** Mirrors adminLoginSchema in hacktive-be-core/src/auth/auth.model.ts */
export const adminLoginSchema = z.object({
  username: z.string().trim().min(3, 'Username minimal 3 karakter').max(50, 'Username maksimal 50 karakter'),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(128, 'Kata sandi maksimal 128 karakter'),
})

export type AdminLoginInput = z.infer<typeof adminLoginSchema>
