<script setup lang="ts">
// Aksiyalar [T10]: hammaga, kolleksiyaga yoki tanlangan atirlarga chegirma, muddat bilan. Saytda narx avtomatik tushadi.
import { sum, dt } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api } = useAdmin()
type Row = { id: number; title: { uz: string; ru: string }; target: { kind: string; ids?: number[]; slug?: string }; discountType: string; discountValue: number; startsAt: string | null; endsAt: string | null; active: boolean }
const rows = ref<Row[]>([])
const prods = ref<{ id: number; name: string; brand: string }[]>([])
const err = ref('')
const COLL: Record<string, string> = { men: 'Erkaklar uchun', women: 'Ayollar uchun', unisex: 'Uniseks', new: 'Yangi', top: 'Top', summer: 'Yozgi', evening: 'Kechki' }
const blank = () => ({ title: { uz: '', ru: '' }, kind: 'all', slug: 'women', ids: [] as number[], discountType: 'percent', discountValue: 10, startsAt: '', endsAt: '' })
const f = reactive(blank())
const edit = ref<number | null>(null)
const day = (s: string | null) => (s ? s.slice(0, 10) : '')
const pname = (id: number) => prods.value.find(p => p.id === id)?.name ?? `#${id}`

async function refresh() {
  try { [rows.value, prods.value] = await Promise.all([api<Row[]>('/api/admin/catalog/promotions'), prods.value.length ? prods.value : api('/api/admin/catalog/products')]) } catch (e: any) { err.value = e.message }
}
onMounted(refresh)
function open(r?: Row) {
  edit.value = r ? r.id : 0
  Object.assign(f, r ? { title: { ...r.title }, kind: r.target.kind, slug: r.target.slug ?? 'women', ids: [...(r.target.ids ?? [])], discountType: r.discountType, discountValue: r.discountValue, startsAt: day(r.startsAt), endsAt: day(r.endsAt) } : blank())
}
async function save() {
  err.value = ''
  if (f.kind === 'product' && !f.ids.length) { err.value = 'Kamida bitta atir tanlang'; return }
  const body = {
    title: f.title, discountType: f.discountType, discountValue: f.discountValue,
    target: f.kind === 'product' ? { kind: 'product', ids: f.ids } : f.kind === 'collection' ? { kind: 'collection', slug: f.slug } : { kind: 'all' },
    startsAt: f.startsAt || null, endsAt: f.endsAt ? `${f.endsAt}T23:59:59` : null
  }
  try {
    if (edit.value) await api(`/api/admin/catalog/promotions/${edit.value}`, { method: 'PATCH', body })
    else await api('/api/admin/catalog/promotions', { method: 'POST', body })
    edit.value = null; await refresh()
  } catch (e: any) { err.value = e.message.startsWith('title') ? 'Nomini kiriting' : e.message.startsWith('discount') ? "Chegirmani to'g'ri kiriting (foiz 1–90)" : e.message }
}
async function toggle(r: Row) { await api(`/api/admin/catalog/promotions/${r.id}`, { method: 'PATCH', body: { active: !r.active } }); await refresh() }
async function del(r: Row) { if (!confirm(`"${r.title.uz}" o'chirilsinmi?`)) return; await api(`/api/admin/catalog/promotions/${r.id}`, { method: 'DELETE' }); await refresh() }
const who = (r: Row) => r.target.kind === 'all' ? 'Barcha atirlar' : r.target.kind === 'collection' ? COLL[r.target.slug ?? ''] ?? r.target.slug : `${r.target.ids?.length ?? 0} ta atir`
const state = (r: Row) => {
  const now = Date.now()
  if (!r.active) return ['gray', "O'chiq"]
  if (r.endsAt && new Date(r.endsAt).getTime() < now) return ['red', 'Tugagan']
  if (r.startsAt && new Date(r.startsAt).getTime() > now) return ['amber', 'Kutilmoqda']
  return ['green', 'Ishlayapti']
}
</script>

<template>
  <div class="ak">
    <h1>Katalog</h1>
    <AdminCatTabs />
    <div class="row"><button class="b pri" @click="open()">+ Yangi aksiya</button><span class="muted sm">Aksiya ishlayotganda saytda narx avtomatik tushadi va eski narx chizib ko'rsatiladi. Bir atirga bir nechta aksiya to'g'ri kelsa, eng kattasi olinadi.</span></div>

    <section v-if="edit !== null" class="card fm">
      <h3>{{ edit ? 'Aksiyani tahrirlash' : 'Yangi aksiya' }}</h3>
      <div class="g">
        <label class="f">Nomi (uz)<input v-model="f.title.uz" class="in" placeholder="Bahorgi chegirma"></label>
        <label class="f">Nomi (ru)<input v-model="f.title.ru" class="in"></label>
        <label class="f">Kimga<select v-model="f.kind" class="in"><option value="all">Barcha atirlar</option><option value="collection">Kolleksiya</option><option value="product">Tanlangan atirlar</option></select></label>
        <label v-if="f.kind === 'collection'" class="f">Kolleksiya<select v-model="f.slug" class="in"><option v-for="(v, k) in COLL" :key="k" :value="k">{{ v }}</option></select></label>
        <label class="f">Turi<select v-model="f.discountType" class="in"><option value="percent">Foiz (%)</option><option value="amount">Summa (so'm)</option></select></label>
        <label class="f">Chegirma<input v-model.number="f.discountValue" type="number" min="1" class="in"></label>
        <label class="f">Boshlanishi<input v-model="f.startsAt" type="date" class="in"></label>
        <label class="f">Tugashi<input v-model="f.endsAt" type="date" class="in"></label>
      </div>
      <div v-if="f.kind === 'product'" class="f">
        <span>Atirlar</span>
        <div class="chips"><span v-for="(id, i) in f.ids" :key="id" class="chip">{{ pname(id) }} <button type="button" @click="f.ids.splice(i, 1)">✕</button></span></div>
        <AdminProductPick :products="prods" :exclude="f.ids" @pick="id => f.ids.push(id)" />
      </div>
      <div class="row"><button class="b pri" @click="save">Saqlash</button><button class="b" @click="edit = null">Bekor</button></div>
    </section>
    <p v-if="err" class="err">{{ err }}</p>

    <div class="list">
      <div v-for="r in rows" :key="r.id" class="card it">
        <div class="tx">
          <b>{{ r.title.uz }}</b>
          <span class="muted sm">{{ who(r) }} · <b class="num">{{ r.discountType === 'percent' ? `−${r.discountValue}%` : `−${sum(r.discountValue)}` }}</b><template v-if="r.startsAt || r.endsAt"> · {{ r.startsAt ? dt(r.startsAt) : '…' }} — {{ r.endsAt ? dt(r.endsAt) : '…' }}</template></span>
        </div>
        <div class="ac">
          <button class="tag" :class="state(r)[0]" @click="toggle(r)">{{ state(r)[1] }}</button>
          <button class="b sm" @click="open(r)">Tahrir</button><button class="b sm bad" @click="del(r)">O'chirish</button>
        </div>
      </div>
      <p v-if="!rows.length" class="empty">Aksiya yo'q</p>
    </div>
  </div>
</template>

<style scoped>
.ak { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.ak h1 { margin: 0; }
.fm { display: grid; gap: 10px; max-width: 820px; }
h3 { font-family: var(--f-ui); font-size: 15px; font-weight: 700; margin: 0; }
.g { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; }
.f > span { font-size: 13px; font-weight: 600; }
.sm { font-size: 12.5px; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { display: inline-flex; align-items: center; gap: 4px; background: #E4ECFB; color: #1E3F8A; border-radius: 999px; padding: 3px 4px 3px 10px; font-size: 13px; }
.chip button { border: 0; background: none; color: inherit; width: 22px; height: 22px; }
.list { display: grid; gap: 8px; }
.it { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
.tx { display: grid; gap: 2px; }
.ac { display: flex; gap: 6px; align-items: center; }
.tag { border: 0; cursor: pointer; }
.b.sm { min-height: 30px; padding: 0 10px; font-size: 12.5px; }
</style>
