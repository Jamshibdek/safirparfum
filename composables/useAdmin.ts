// Admin panel holati: joriy xodim va API so'rovlari (401 → kirish sahifasi).
type Me = { id: number; role: 'admin' | 'operator'; name: string }

export function useAdmin() {
  const me = useState<Me | null>('adm-me', () => null)
  const ready = useState('adm-ready', () => false)

  async function api<T = any>(url: string, opts: Parameters<typeof $fetch>[1] = {}): Promise<T> {
    try {
      return await $fetch<T>(url, opts as any)
    } catch (e: any) {
      if (e?.statusCode === 401) { me.value = null; await navigateTo('/admin') }
      throw new Error(e?.data?.statusMessage || e?.statusMessage || 'Xatolik')
    }
  }
  async function load() {
    const r = await $fetch<{ staff: Me | null; needsSetup: boolean; dbReady: boolean }>('/api/admin/auth/me')
    me.value = r.staff; ready.value = true
    return r
  }
  async function logout() {
    await $fetch('/api/admin/auth/logout', { method: 'POST' })
    me.value = null
    await navigateTo('/admin')
  }
  return { me, ready, api, load, logout }
}
