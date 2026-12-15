// Xodimlar sessiyasi: h3 shifrlangan cookie (NUXT_SESSION_SECRET, kamida 32 belgi).
import type { H3Event } from 'h3'

export type StaffSession = { id: number; role: 'admin' | 'operator'; name: string }

function secret() {
  const s = process.env.NUXT_SESSION_SECRET
  if (s && s.length >= 32) return s
  // Demo rejimda (haqiqiy baza yo'q) vaqtinchalik kalit; baza ulanganda env majburiy.
  if (import.meta.dev || isDemo()) return 'dev-only-session-secret-change-me-0123456789'
  throw createError({ statusCode: 500, statusMessage: 'NUXT_SESSION_SECRET is not set' })
}

export function staffSession(event: H3Event) {
  return useSession<{ staff?: StaffSession }>(event, {
    password: secret(),
    name: 'sp-admin',
    maxAge: 60 * 60 * 24 * 14,
    cookie: { httpOnly: true, sameSite: 'lax', secure: !import.meta.dev, path: '/' }
  })
}

export async function getStaff(event: H3Event) {
  return (await staffSession(event)).data.staff ?? null
}

export async function requireStaff(event: H3Event, role?: 'admin') {
  const s = await getStaff(event)
  if (!s) throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  if (role && s.role !== role) throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  return s
}
