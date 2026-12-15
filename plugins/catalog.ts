// Katalogni bazadan olib, lib/catalog ichidagi ro'yxatlarni yangilaydi (SSR'da olinadi, klientga payload orqali o'tadi).
import { applyCatalog, type CatalogPayload } from '~/lib/catalog'

export default defineNuxtPlugin({
  name: 'catalog',
  enforce: 'pre',
  async setup() {
    const st = useState<CatalogPayload | null>('catalog', () => null)
    if (!st.value) {
      try { st.value = await $fetch<CatalogPayload>('/api/catalog') } catch { /* baza ishlamasa — JSON'dagi katalog qoladi */ }
    }
    if (st.value) applyCatalog(st.value)
  }
})
