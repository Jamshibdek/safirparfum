<script setup lang="ts">
// Katalog: atirlar ro'yxati [2-bosqich]. Narx, qoldiq va holat; yangi atir qo'shish.
import { sum } from '~/utils/crm-labels'
import { brands } from '~/lib/catalog'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api, me } = useAdmin()
type Row = { id: number; slug: string; name: string; brand: string; gender: string; active: boolean; image: string | null; badge: string | null; variants: { ml: number; price: number; stock: number; active: boolean }[] }
const rows = ref<Row[]>([])
const q = ref('')
const show = ref<'all' | 'on' | 'off' | 'low'>('all')
const err = ref('')
const loading = ref(true)
const nf = reactive({ name: '', brand: 'safir', gender: 'unisex' })
const brandName = (s: string) => brands.find(b => b.slug === s)?.name ?? s
const G: Record<string, string> = { men: 'Erkak', women: 'Ayol', unisex: 'Uniseks' }

async function refresh() {
  try { rows.value = await api<Row[]>('/api/admin/catalog/products') } catch (e: any) { err.value = e.message } finally { loading.value = false }
}
onMounted(refresh)
const live = (r: Row) => r.variants.filter(v => v.active)
const stock = (r: Row) => live(r).reduce((s, v) => s + v.stock, 0)
const list = computed(() => {
  const s = q.value.trim().toLowerCase()
  return rows.value.filter(r => {
    if (s && !`${r.name} ${brandName(r.brand)} ${r.slug}`.toLowerCase().includes(s)) return false
    if (show.value === 'on') return r.active
    if (show.value === 'off') return !r.active
    if (show.value === 'low') return r.active && stock(r) <= 3
    return true
  })
})
const n = computed(() => ({ all: rows.value.length, on: rows.value.filter(r => r.active).length, off: rows.value.filter(r => !r.active).length, low: rows.value.filter(r => r.active && stock(r) <= 3).length }))

async function toggle(r: Row) {
  try { await api(`/api/admin/catalog/products/${r.id}`, { method: 'PATCH', body: { active: !r.active } }); r.active = !r.active } catch (e: any) { err.value = e.message }
}
async function create() {
  err.value = ''
  try {
    const { id } = await api<{ id: number }>('/api/admin/catalog/products', { method: 'POST', body: nf })
    navigateTo(`/admin/katalog/${id}`)
  } catch { err.value = 'Atir nomini kiriting' }
}
</script>

<template>
  <div class="kt">
    <h1>Katalog</h1>
    <AdminCatTabs />
    <p v-if="me && me.role !== 'admin'" class="muted">Faqat admin uchun.</p>
    <template v-else>
      <div class="row top">
        <input v-model="q" class="in s" placeholder="Nomi yoki brend…">
        <div class="tabs sm">
          <button :class="{ on: show === 'all' }" @click="show = 'all'">Hammasi {{ n.all }}</button>
          <button :class="{ on: show === 'on' }" @click="show = 'on'">Sotuvda {{ n.on }}</button>
          <button :class="{ on: show === 'off' }" @click="show = 'off'">Yashirin {{ n.off }}</button>
          <button :class="{ on: show === 'low' }" @click="show = 'low'">Kam qolgan {{ n.low }}</button>
        </div>
      </div>

      <details class="card add">
        <summary class="b pri">+ Yangi atir</summary>
        <div class="g">
          <label class="f">Nomi<input v-model="nf.name" class="in" placeholder="Masalan: Velour 21"></label>
          <label class="f">Brend<select v-model="nf.brand" class="in"><option v-for="b in brands" :key="b.slug" :value="b.slug">{{ b.name }}</option></select></label>
          <label class="f">Kim uchun<select v-model="nf.gender" class="in"><option value="women">Ayol</option><option value="men">Erkak</option><option value="unisex">Uniseks</option></select></label>
        </div>
        <button class="b pri" @click="create">Yaratish va tahrirlash</button>
        <p class="muted sm">Yangi atir yashirin holatda yaratiladi: narx va rasm qo'shib, "Sotuvda" qilasiz.</p>
      </details>

      <p v-if="loading" class="muted">Yuklanmoqda…</p>
      <div v-else class="list">
        <NuxtLink v-for="r in list" :key="r.id" :to="`/admin/katalog/${r.id}`" class="card it" :class="{ off: !r.active }">
          <span class="ph"><img v-if="r.image" :src="`${r.image}-sm.webp`" alt="" loading="lazy"><span v-else>{{ r.name.slice(0, 1) }}</span></span>
          <span class="tx">
            <b>{{ r.name }}</b>
            <small class="muted">{{ brandName(r.brand) }} · {{ G[r.gender] }}</small>
            <span class="vs">
              <span v-for="v in live(r)" :key="v.ml" class="v" :class="{ z: !v.stock }">{{ v.ml }} ml · <span class="num">{{ sum(v.price) }}</span> · {{ v.stock }} dona</span>
              <span v-if="!live(r).length" class="tag amber">Narx kiritilmagan</span>
            </span>
          </span>
          <span class="st">
            <span v-if="r.badge" class="tag violet">{{ r.badge === 'top' ? 'Top' : r.badge === 'new' ? 'Yangi' : 'Aksiya' }}</span>
            <button class="b sm" :class="r.active ? 'ok' : ''" @click.prevent="toggle(r)">{{ r.active ? 'Sotuvda' : 'Yashirin' }}</button>
          </span>
        </NuxtLink>
        <p v-if="!list.length" class="empty">Hech narsa topilmadi</p>
      </div>
      <p v-if="err" class="err">{{ err }}</p>
    </template>
  </div>
</template>

<style scoped>
.kt { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.kt h1 { margin: 0; }
.top { justify-content: space-between; }
.s { max-width: 320px; }
.tabs.sm { margin: 0; min-width: 0; max-width: 100%; }
.add { display: grid; gap: 10px; }
.add summary { list-style: none; justify-self: start; }
.add summary::-webkit-details-marker { display: none; }
.add:not([open]) { padding: 0; border: 0; background: none; }
.g { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; }
.sm { font-size: 12.5px; }
.list { display: grid; gap: 8px; }
.it { display: grid; grid-template-columns: 56px minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 12px; color: inherit; }
.it:hover { border-color: #B9C0CF; }
.it.off { opacity: .65; }
.ph { width: 56px; height: 56px; border-radius: 10px; background: #F3F4F7; display: grid; place-items: center; overflow: hidden; font-weight: 700; color: var(--a-mute); }
.ph img { width: 100%; height: 100%; object-fit: cover; }
.tx { display: grid; gap: 2px; min-width: 0; }
.tx b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vs { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 12.5px; margin-top: 2px; }
.v.z { color: #B3261E; }
.st { display: grid; gap: 6px; justify-items: end; }
.b.sm { min-height: 32px; padding: 0 10px; font-size: 12.5px; }
@media (max-width: 560px) {
  .it { grid-template-columns: 48px minmax(0, 1fr); }
  .ph { width: 48px; height: 48px; }
  .st { grid-column: 1 / -1; display: flex; justify-content: flex-end; }
}
</style>
