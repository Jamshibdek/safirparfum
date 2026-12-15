<script setup lang="ts">
// So'rov kartasi: mijoz, qo'ng'iroq, amallar [T3, T4], qo'lda buyurtma [T16], tarix.
import { products } from '~/lib/catalog'
import { LEAD_STATUS, LEAD_SOURCE, REJECT_REASON, ORDER_STATUS, DELIVERY, PAY_PLAN, ACT_KIND, sum, dt } from '~/utils/crm-labels'

const props = defineProps<{ id: number }>()
const emit = defineEmits<{ close: []; changed: [] }>()
const { api } = useAdmin()

const d = ref<any>(null)
const err = ref('')
const busy = ref(false)
const mode = ref<'' | 'callback' | 'reject' | 'order'>('')
const note = ref('')
const reason = ref('')
const cbAt = ref('')

async function fetchLead() {
  err.value = ''
  try { d.value = await api(`/api/admin/leads/${props.id}`) } catch (e: any) { err.value = e.message }
}
watch(() => props.id, () => { mode.value = ''; note.value = ''; fetchLead() }, { immediate: true })

const pad = (n: number) => String(n).padStart(2, '0')
const local = (x: Date) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`
function quick(kind: 'h1' | 'h3' | 'eve' | 'tom') {
  const x = new Date()
  if (kind === 'h1') x.setHours(x.getHours() + 1)
  if (kind === 'h3') x.setHours(x.getHours() + 3)
  if (kind === 'eve') { x.setHours(17, 0, 0, 0); if (x < new Date()) x.setDate(x.getDate() + 1) }
  if (kind === 'tom') { x.setDate(x.getDate() + 1); x.setHours(10, 0, 0, 0) }
  cbAt.value = local(x)
}

async function act(action: string, extra: Record<string, unknown> = {}) {
  err.value = ''; busy.value = true
  try {
    await api(`/api/admin/leads/${props.id}/action`, { method: 'POST', body: { action, note: note.value || undefined, ...extra } })
    note.value = ''; mode.value = ''
    emit('changed')
    await fetchLead()
  } catch (e: any) { err.value = e.message } finally { busy.value = false }
}
function doCallback() {
  if (!cbAt.value) { err.value = 'Vaqtni tanlang'; return }
  act('callback', { at: new Date(cbAt.value).toISOString() })
}
function doReject() {
  if (!reason.value) { err.value = 'Sababni tanlang'; return }
  if (reason.value === 'other' && !note.value.trim()) { err.value = 'Izoh yozing'; return }
  act('reject', { reason: reason.value })
}
function doConvert() {
  if (d.value?.order) act('convert') // saytdan kelgan buyurtma: tasdiqlash
  else mode.value = 'order' // qo'ng'iroq so'rovi: buyurtmani qo'lda tuzish
}

// ---- qo'lda buyurtma ----
const ord = reactive({ name: '', items: [] as { slug: string; ml: number; qty: number }[], delivery: 'courier', city: 'Toshkent', street: '', deliveryPrice: 0, paymentPlan: 'cash', note: '' })
const pq = ref('')
const found = computed(() => {
  const q = pq.value.trim().toLowerCase()
  if (q.length < 2) return []
  return products.filter(p => p.name.toLowerCase().includes(q) || p.slug.includes(q)).slice(0, 6)
})
const bySlug = (s: string) => products.find(p => p.slug === s)
function addItem(slug: string) { const p = bySlug(slug)!; ord.items.push({ slug, ml: p.sizes[0].ml, qty: 1 }); pq.value = '' }
const ordSum = computed(() => ord.items.reduce((s, i) => s + (bySlug(i.slug)?.sizes.find(z => z.ml === i.ml)?.price ?? 0) * i.qty, 0))
watch(() => d.value?.customer?.name, n => { if (n && !ord.name) ord.name = n })
async function createOrder() {
  if (!ord.items.length) { err.value = "Kamida bitta atir qo'shing"; return }
  err.value = ''; busy.value = true
  try {
    const o = await api<any>('/api/admin/orders', {
      method: 'POST',
      body: {
        leadId: props.id, name: ord.name || undefined, items: ord.items, delivery: ord.delivery, deliveryPrice: ord.deliveryPrice,
        paymentPlan: ord.paymentPlan, note: ord.note || undefined,
        address: ord.delivery === 'courier' || ord.delivery === 'bts' ? { city: ord.city, street: ord.street } : {}
      }
    })
    emit('changed')
    await navigateTo(`/admin/buyurtmalar/${o.id}`)
  } catch (e: any) { err.value = e.message } finally { busy.value = false }
}
const open = computed(() => d.value && ['new', 'no_answer', 'callback'].includes(d.value.lead.status))
</script>

<template>
  <div class="lp">
    <div class="hd">
      <button class="b" aria-label="Yopish" @click="emit('close')"><AdminIcon name="back" /></button>
      <span v-if="d" class="tag" :class="LEAD_STATUS[d.lead.status]?.c">{{ LEAD_STATUS[d.lead.status]?.t }}</span>
      <span class="muted">#{{ id }}</span>
    </div>
    <p v-if="!d && !err" class="muted">Yuklanmoqda…</p>
    <template v-if="d">
      <section class="who">
        <h2>{{ d.customer.name || 'Ismi yo\'q' }}</h2>
        <a v-if="d.customer.tel" :href="`tel:${d.customer.tel}`" class="b pri lg call"><AdminIcon name="phone" />{{ d.customer.phone }}</a>
        <span v-else class="num">{{ d.customer.phone }}</span>
        <p class="muted">{{ LEAD_SOURCE[d.lead.source] || d.lead.source }} · {{ dt(d.lead.createdAt) }}<template v-if="d.lead.attempts"> · {{ d.lead.attempts }}-urinish</template></p>
        <p v-if="d.lead.callbackAt && d.lead.status === 'callback'" class="cb"><AdminIcon name="clock" :size="15" /> Qayta qo'ng'iroq: <b>{{ dt(d.lead.callbackAt) }}</b></p>
        <p v-if="d.lead.note" class="nt">{{ d.lead.note }}</p>
      </section>

      <section v-if="d.order" class="card ord">
        <div class="row"><b>Buyurtma #{{ d.order.number }}</b><span class="tag" :class="ORDER_STATUS[d.order.status]?.c">{{ ORDER_STATUS[d.order.status]?.t }}</span></div>
        <ul><li v-for="i in d.items" :key="i.id">{{ i.title }} · {{ i.ml }} ml × {{ i.qty }} <span class="num muted">{{ sum(i.price * i.qty) }}</span></li></ul>
        <div class="row"><span class="muted">{{ DELIVERY[d.order.delivery] }} · {{ PAY_PLAN[d.order.paymentPlan] || d.order.paymentPlan }}</span><b class="num">{{ sum(d.order.total) }}</b></div>
        <p v-if="d.order.address?.street" class="muted">{{ d.order.address.city }}, {{ d.order.address.street }}</p>
        <NuxtLink :to="`/admin/buyurtmalar/${d.order.id}`" class="lnk">Buyurtmani ochish →</NuxtLink>
      </section>

      <section v-if="open && mode === ''" class="acts">
        <button class="b ok lg" :disabled="busy" @click="doConvert">{{ d.order ? 'Tasdiqlash: buyurtma berdi' : 'Buyurtma berdi' }}</button>
        <button class="b lg" :disabled="busy" @click="act('no_answer')">Ko'tarmadi</button>
        <button class="b lg" :disabled="busy" @click="mode = 'callback'; quick('eve')">Qayta qo'ng'iroq…</button>
        <button class="b lg bad" :disabled="busy" @click="mode = 'reject'">Rad etdi…</button>
        <button class="b" :disabled="busy" @click="act('trash')">Trash (noto'g'ri raqam)</button>
      </section>
      <section v-else-if="d && !open && mode === ''" class="acts">
        <button class="b" :disabled="busy" @click="act('reopen')">Qayta ochish</button>
      </section>

      <section v-if="mode === 'callback'" class="card sub">
        <b>Qachon qo'ng'iroq qilinsin?</b>
        <div class="row"><button class="b" @click="quick('h1')">1 soatdan keyin</button><button class="b" @click="quick('h3')">3 soatdan keyin</button><button class="b" @click="quick('eve')">17:00</button><button class="b" @click="quick('tom')">Ertaga 10:00</button></div>
        <input v-model="cbAt" type="datetime-local" class="in">
        <div class="row"><button class="b pri" :disabled="busy" @click="doCallback">Saqlash</button><button class="b" @click="mode = ''">Bekor</button></div>
      </section>
      <section v-if="mode === 'reject'" class="card sub">
        <b>Rad etish sababi</b>
        <div class="reasons"><label v-for="(t, k) in REJECT_REASON" :key="k" class="rr"><input v-model="reason" type="radio" :value="k"> {{ t }}</label></div>
        <div class="row"><button class="b bad" :disabled="busy" @click="doReject">Rad etildi deb belgilash</button><button class="b" @click="mode = ''">Bekor</button></div>
      </section>
      <section v-if="mode === 'order'" class="card sub">
        <b>Yangi buyurtma</b>
        <label class="f">Mijoz ismi<input v-model="ord.name" class="in"></label>
        <label class="f">Atir qo'shish<input v-model="pq" class="in" placeholder="Nomidan qidiring…"></label>
        <div v-if="found.length" class="found"><button v-for="p in found" :key="p.slug" class="b" @click="addItem(p.slug)">{{ p.name }}</button></div>
        <div v-for="(i, n) in ord.items" :key="n" class="it">
          <span class="nm">{{ bySlug(i.slug)?.name }}</span>
          <select v-model.number="i.ml" class="in sm"><option v-for="s in bySlug(i.slug)?.sizes" :key="s.ml" :value="s.ml">{{ s.ml }} ml · {{ sum(s.price) }}</option></select>
          <input v-model.number="i.qty" type="number" min="1" class="in qty">
          <button class="b" aria-label="O'chirish" @click="ord.items.splice(n, 1)"><AdminIcon name="x" /></button>
        </div>
        <div class="grid2">
          <label class="f">Yetkazish<select v-model="ord.delivery" class="in"><option v-for="(t, k) in DELIVERY" :key="k" :value="k">{{ t }}</option></select></label>
          <label class="f">To'lov<select v-model="ord.paymentPlan" class="in"><option v-for="(t, k) in PAY_PLAN" :key="k" :value="k">{{ t }}</option></select></label>
          <template v-if="ord.delivery === 'courier' || ord.delivery === 'bts'">
            <label class="f">Shahar / viloyat<input v-model="ord.city" class="in"></label>
            <label class="f">Manzil<input v-model="ord.street" class="in"></label>
          </template>
          <label class="f">Yetkazish narxi<input v-model.number="ord.deliveryPrice" type="number" min="0" step="1000" class="in"></label>
        </div>
        <label class="f">Izoh<input v-model="ord.note" class="in"></label>
        <div class="row"><b class="num">Jami: {{ sum(ordSum + (ord.deliveryPrice || 0)) }}</b></div>
        <div class="row"><button class="b ok" :disabled="busy" @click="createOrder">Buyurtmani yaratish</button><button class="b" @click="mode = ''">Bekor</button></div>
      </section>

      <section class="card sub">
        <label class="f">Izoh<textarea v-model="note" class="in" placeholder="Suhbat haqida qisqa izoh…" /></label>
        <div class="row"><button class="b" :disabled="busy || !note.trim()" @click="act('note')">Izohni saqlash</button></div>
      </section>
      <p v-if="err" class="err">{{ err }}</p>

      <section v-if="d.pastOrders.length" class="hist">
        <b>Avvalgi buyurtmalari</b>
        <p v-for="o in d.pastOrders" :key="o.number" class="muted">#{{ o.number }} · {{ sum(o.total) }} · {{ ORDER_STATUS[o.status]?.t }} · {{ dt(o.createdAt) }}</p>
      </section>
      <section class="hist">
        <b>Tarix</b>
        <div v-for="h in d.history" :key="h.id" class="h">
          <span class="muted">{{ dt(h.createdAt) }}</span>
          <span>{{ ACT_KIND[h.kind] || h.kind }}<template v-if="h.data?.reason"> — {{ REJECT_REASON[h.data.reason] }}</template><template v-if="h.data?.at && h.kind === 'callback'"> — {{ dt(h.data.at) }}</template><template v-if="h.data?.note">: {{ h.data.note }}</template></span>
          <span class="muted">{{ h.staff || 'sayt' }}</span>
        </div>
      </section>
    </template>
    <p v-else-if="err" class="err">{{ err }}</p>
  </div>
</template>

<style scoped>
.lp { display: grid; gap: 14px; align-content: start; }
.hd { display: flex; align-items: center; gap: 10px; }
.who { display: grid; gap: 6px; justify-items: start; }
.who h2 { font-family: var(--f-ui); font-size: 20px; font-weight: 700; margin: 0; }
.call { font-size: 17px; }
.who p { margin: 0; }
.cb { display: flex; align-items: center; gap: 6px; color: #5B2DA0; }
.nt { background: #FFF8E6; border-radius: 10px; padding: 8px 12px; }
.ord { display: grid; gap: 8px; }
.ord ul { margin: 0; padding-left: 18px; display: grid; gap: 2px; }
.ord .row { justify-content: space-between; }
.lnk { color: var(--a-acc); font-weight: 600; }
.acts { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.acts .ok { grid-column: 1 / -1; }
.sub { display: grid; gap: 10px; }
.reasons { display: grid; gap: 6px; }
.rr { display: flex; gap: 8px; align-items: center; }
.found { display: flex; flex-wrap: wrap; gap: 6px; }
.it { display: grid; grid-template-columns: minmax(0, 1fr) 150px 64px auto; gap: 6px; align-items: center; }
.it .nm { font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.hist { display: grid; gap: 6px; }
.hist p { margin: 0; }
.h { display: grid; grid-template-columns: 90px minmax(0, 1fr) auto; gap: 8px; font-size: 13px; }
@media (max-width: 520px) {
  .it { grid-template-columns: minmax(0, 1fr) 64px auto; }
  .it .nm { grid-column: 1 / -1; }
  .grid2 { grid-template-columns: 1fr; }
  .h { grid-template-columns: 1fr; gap: 0; padding-bottom: 4px; border-bottom: 1px solid var(--a-line); }
}
</style>
