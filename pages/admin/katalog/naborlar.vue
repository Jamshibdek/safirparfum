<script setup lang="ts">
// Naborlar [T17]: tayyor tarkib (aniq atirlar) yoki tanlov ("istalgan 3 ta 20 ml"). Narx nabor uchun alohida.
import { sum } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api } = useAdmin()
type Item = { productId: number; ml: number; qty: number; name?: string }
type Row = { id: number; slug: string; name: { uz: string; ru: string }; price: number; oldPrice: number | null; image: string | null; rule: { count: number; ml: number } | null; active: boolean; items: Item[] }
type P = { id: number; name: string; brand: string; variants: { ml: number; price: number; active: boolean }[] }
const rows = ref<Row[]>([])
const prods = ref<P[]>([])
const err = ref('')
const SIZES = [10, 20, 30, 50, 100]
const blank = () => ({ name: { uz: '', ru: '' }, price: 0, oldPrice: null as number | null, image: '', mode: 'fixed', count: 3, ml: 20, items: [] as Item[] })
const f = reactive(blank())
const edit = ref<number | null>(null)
const pname = (id: number) => prods.value.find(p => p.id === id)?.name ?? `#${id}`
const vprice = (it: Item) => prods.value.find(p => p.id === it.productId)?.variants.find(v => v.ml === it.ml)?.price ?? 0
const itemsSum = computed(() => f.items.reduce((s, i) => s + vprice(i) * i.qty, 0))

async function refresh() {
  try { [rows.value, prods.value] = await Promise.all([api<Row[]>('/api/admin/catalog/bundles'), prods.value.length ? prods.value : api<P[]>('/api/admin/catalog/products')]) } catch (e: any) { err.value = e.message }
}
onMounted(refresh)
function open(r?: Row) {
  edit.value = r ? r.id : 0
  Object.assign(f, r
    ? { name: { ...r.name }, price: r.price, oldPrice: r.oldPrice, image: r.image ?? '', mode: r.rule ? 'rule' : 'fixed', count: r.rule?.count ?? 3, ml: r.rule?.ml ?? 20, items: r.items.map(i => ({ productId: i.productId, ml: i.ml, qty: i.qty })) }
    : blank())
}
function addItem(id: number) {
  const p = prods.value.find(x => x.id === id)
  const ml = p?.variants.find(v => v.active)?.ml ?? 50
  f.items.push({ productId: id, ml, qty: 1 })
}
async function save() {
  err.value = ''
  if (f.mode === 'fixed' && !f.items.length) { err.value = "Naborga atir qo'shing"; return }
  const body = {
    name: f.name, price: f.price, oldPrice: f.oldPrice || (f.mode === 'fixed' && itemsSum.value > f.price ? itemsSum.value : null),
    image: f.image || null, rule: f.mode === 'rule' ? { count: f.count, ml: f.ml } : null, items: f.mode === 'fixed' ? f.items : []
  }
  try {
    if (edit.value) await api(`/api/admin/catalog/bundles/${edit.value}`, { method: 'PATCH', body })
    else await api('/api/admin/catalog/bundles', { method: 'POST', body })
    edit.value = null; await refresh()
  } catch (e: any) { err.value = e.message.startsWith('name') ? 'Nomini kiriting' : e.message.startsWith('price') ? 'Narxni kiriting' : e.message }
}
async function toggle(r: Row) { await api(`/api/admin/catalog/bundles/${r.id}`, { method: 'PATCH', body: { active: !r.active } }); await refresh() }
async function del(r: Row) { if (!confirm(`"${r.name.uz}" o'chirilsinmi?`)) return; await api(`/api/admin/catalog/bundles/${r.id}`, { method: 'DELETE' }); await refresh() }
</script>

<template>
  <div class="nb">
    <h1>Katalog</h1>
    <AdminCatTabs />
    <div class="row"><button class="b pri" @click="open()">+ Yangi nabor</button></div>

    <section v-if="edit !== null" class="card fm">
      <h3>{{ edit ? 'Naborni tahrirlash' : 'Yangi nabor' }}</h3>
      <div class="g">
        <label class="f">Nomi (uz)<input v-model="f.name.uz" class="in" placeholder="Sovg'a uchun 3 ta atir"></label>
        <label class="f">Nomi (ru)<input v-model="f.name.ru" class="in"></label>
        <label class="f">Nabor narxi (so'm)<input v-model.number="f.price" type="number" min="0" step="1000" class="in"></label>
        <label class="f">Eski narx (ixtiyoriy)<input v-model.number="f.oldPrice" type="number" min="0" step="1000" class="in" :placeholder="itemsSum ? String(itemsSum) : '—'"></label>
        <label class="f">Rasm yo'li (ixtiyoriy)<input v-model="f.image" class="in" placeholder="/media/p/nom"></label>
      </div>
      <div class="tabs"><button :class="{ on: f.mode === 'fixed' }" @click="f.mode = 'fixed'">Tayyor tarkib</button><button :class="{ on: f.mode === 'rule' }" @click="f.mode = 'rule'">Mijoz o'zi tanlaydi</button></div>
      <template v-if="f.mode === 'fixed'">
        <div v-for="(it, i) in f.items" :key="i" class="ir">
          <span class="nm">{{ pname(it.productId) }}</span>
          <select v-model.number="it.ml" class="in"><option v-for="ml in SIZES" :key="ml" :value="ml">{{ ml }} ml</option></select>
          <input v-model.number="it.qty" type="number" min="1" max="10" class="in q" aria-label="Soni">
          <span class="num muted">{{ sum(vprice(it) * it.qty) }}</span>
          <button type="button" class="b sm bad" @click="f.items.splice(i, 1)">✕</button>
        </div>
        <AdminProductPick :products="prods" @pick="addItem" />
        <p v-if="itemsSum" class="muted sm">Alohida olinsa: <b class="num">{{ sum(itemsSum) }}</b><template v-if="f.price && f.price < itemsSum"> · mijoz tejaydi: <b class="num">{{ sum(itemsSum - f.price) }}</b></template></p>
      </template>
      <div v-else class="g">
        <label class="f">Nechta atir<input v-model.number="f.count" type="number" min="2" max="10" class="in"></label>
        <label class="f">Hajmi<select v-model.number="f.ml" class="in"><option v-for="ml in SIZES" :key="ml" :value="ml">{{ ml }} ml</option></select></label>
        <p class="muted sm">Saytda: "istalgan {{ f.count }} ta {{ f.ml }} ml — {{ sum(f.price) }}". Mijoz atirlarni o'zi tanlaydi.</p>
      </div>
      <div class="row"><button class="b pri" @click="save">Saqlash</button><button class="b" @click="edit = null">Bekor</button></div>
    </section>
    <p v-if="err" class="err">{{ err }}</p>

    <div class="list">
      <div v-for="r in rows" :key="r.id" class="card it">
        <div class="tx">
          <b>{{ r.name.uz }}</b>
          <span class="sm"><b class="num">{{ sum(r.price) }}</b> <s v-if="r.oldPrice" class="muted num">{{ sum(r.oldPrice) }}</s></span>
          <span class="muted sm">{{ r.rule ? `Istalgan ${r.rule.count} ta × ${r.rule.ml} ml` : r.items.map(i => `${i.name} ${i.ml} ml${i.qty > 1 ? ` ×${i.qty}` : ''}`).join(', ') }}</span>
        </div>
        <div class="ac">
          <button class="tag" :class="r.active ? 'green' : 'gray'" @click="toggle(r)">{{ r.active ? 'Sotuvda' : 'Yashirin' }}</button>
          <button class="b sm" @click="open(r)">Tahrir</button><button class="b sm bad" @click="del(r)">O'chirish</button>
        </div>
      </div>
      <p v-if="!rows.length" class="empty">Hali nabor yo'q</p>
    </div>
  </div>
</template>

<style scoped>
.nb { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.nb h1 { margin: 0; }
.fm { display: grid; gap: 10px; max-width: 820px; }
h3 { font-family: var(--f-ui); font-size: 15px; font-weight: 700; margin: 0; }
.g { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; align-items: end; }
.sm { font-size: 12.5px; margin: 0; }
.tabs { margin: 0; }
.ir { display: grid; grid-template-columns: minmax(0, 1fr) 96px 64px auto auto; gap: 6px; align-items: center; }
.ir .nm { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.list { display: grid; gap: 8px; }
.it { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
.tx { display: grid; gap: 2px; min-width: 0; }
.ac { display: flex; gap: 6px; align-items: center; }
.tag { border: 0; cursor: pointer; }
.b.sm { min-height: 30px; padding: 0 10px; font-size: 12.5px; }
@media (max-width: 520px) { .ir { grid-template-columns: minmax(0, 1fr) 84px 56px auto; } .ir .num { display: none; } }
</style>
