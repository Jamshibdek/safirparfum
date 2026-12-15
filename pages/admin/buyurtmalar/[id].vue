<script setup lang="ts">
// Buyurtma kartasi: holat [T16], to'lovlar [T11, T13], BTS trek [T14], tarix
import { ORDER_STATUS, DELIVERY, PAY_PLAN, PAY_METHOD, ACT_KIND, sum, dt } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api, me } = useAdmin()
const route = useRoute()
const id = computed(() => Number(route.params.id))
const d = ref<any>(null)
const err = ref('')
const busy = ref(false)
const pay = reactive({ amount: 0, method: 'cash', note: '' })
const tracking = ref('')
const cancelReason = ref('')
const askCancel = ref(false)

async function load() {
  try { d.value = await api(`/api/admin/orders/${id.value}`); tracking.value = d.value.shipments[0]?.tracking ?? ''; pay.amount = Math.max(0, d.value.order.total - d.value.order.paid) } catch (e: any) { err.value = e.message }
}
onMounted(load)
async function setStatus(s: string) {
  if (s === 'cancelled' && !askCancel.value) { askCancel.value = true; return }
  if (s === 'cancelled' && !cancelReason.value.trim()) { err.value = 'Bekor qilish sababini yozing'; return }
  if (s === 'shipped' && d.value.order.delivery === 'bts' && !tracking.value.trim()) { err.value = 'BTS trek raqamini kiriting'; return }
  err.value = ''; busy.value = true
  try {
    await api(`/api/admin/orders/${id.value}`, { method: 'PATCH', body: { status: s, cancelReason: cancelReason.value || undefined, tracking: tracking.value || undefined } })
    askCancel.value = false; await load()
  } catch (e: any) { err.value = e.message } finally { busy.value = false }
}
async function addPay() {
  if (!pay.amount) { err.value = 'Summani kiriting'; return }
  err.value = ''; busy.value = true
  try { await api(`/api/admin/orders/${id.value}/payments`, { method: 'POST', body: pay }); pay.note = ''; await load() } catch (e: any) { err.value = e.message } finally { busy.value = false }
}
async function saveTracking() {
  busy.value = true
  try { await api(`/api/admin/orders/${id.value}`, { method: 'PATCH', body: { tracking: tracking.value } }); await load() } catch (e: any) { err.value = e.message } finally { busy.value = false }
}
const left = computed(() => (d.value ? Math.max(0, d.value.order.total - d.value.order.paid) : 0))
</script>

<template>
  <div class="od">
    <NuxtLink to="/admin/buyurtmalar" class="back muted">← Buyurtmalar</NuxtLink>
    <p v-if="!d && !err" class="muted">Yuklanmoqda…</p>
    <template v-if="d">
      <div class="top">
        <h1>Buyurtma #{{ d.order.number }}</h1>
        <span class="tag" :class="ORDER_STATUS[d.order.status]?.c">{{ ORDER_STATUS[d.order.status]?.t }}</span>
        <span class="muted">{{ dt(d.order.createdAt) }} · {{ d.operator || 'operator biriktirilmagan' }}</span>
      </div>
      <div class="cols">
        <div class="l">
          <section class="card">
            <h3>Tarkibi</h3>
            <div v-for="i in d.items" :key="i.id" class="ln"><span>{{ i.title }} · {{ i.ml }} ml × {{ i.qty }}</span><span class="num">{{ sum(i.price * i.qty) }}</span></div>
            <div class="ln muted"><span>Jami mahsulot</span><span class="num">{{ sum(d.order.subtotal) }}</span></div>
            <div v-if="d.order.discount" class="ln muted"><span>Chegirma <template v-if="d.order.promoCode">({{ d.order.promoCode }})</template></span><span class="num">−{{ sum(d.order.discount) }}</span></div>
            <div class="ln muted"><span>Yetkazish</span><span class="num">{{ sum(d.order.deliveryPrice) }}</span></div>
            <div class="ln tot"><b>Jami</b><b class="num">{{ sum(d.order.total) }}</b></div>
          </section>
          <section class="card">
            <h3>Holat</h3>
            <div v-if="d.next.length" class="row">
              <button v-for="s in d.next" :key="s" class="b" :class="{ ok: s === 'delivered' || s === 'confirmed', bad: s === 'cancelled' || s === 'returned' }" :disabled="busy" @click="setStatus(s)">→ {{ ORDER_STATUS[s]?.t }}</button>
            </div>
            <p v-else class="muted">Yakuniy holat.</p>
            <label v-if="askCancel" class="f">Bekor qilish sababi<input v-model="cancelReason" class="in"></label>
            <p v-if="d.order.cancelReason" class="muted">Sabab: {{ d.order.cancelReason }}</p>
            <p v-if="d.order.status === 'delivered' && left > 0" class="muted">To'lov to'liq tushgach, buyurtma avtomatik yopiladi va operatorga komissiya yoziladi.</p>
          </section>
          <section class="card">
            <h3>To'lovlar <span class="num muted">· {{ sum(d.order.paid) }} / {{ sum(d.order.total) }}</span></h3>
            <div class="bar"><span :style="{ width: Math.min(100, (d.order.paid / Math.max(1, d.order.total)) * 100) + '%' }" /></div>
            <div v-for="p in d.payments" :key="p.id" class="ln"><span>{{ PAY_METHOD[p.method] || p.method }} · <span class="muted">{{ dt(p.createdAt) }} · {{ p.staff }}</span><template v-if="p.note"> · {{ p.note }}</template></span><span class="num">{{ sum(p.amount) }}</span></div>
            <div v-if="left > 0 || me?.role === 'admin'" class="pay">
              <input v-model.number="pay.amount" type="number" step="1000" class="in" aria-label="Summa">
              <select v-model="pay.method" class="in" aria-label="Usul"><option v-for="(t, k) in PAY_METHOD" :key="k" :value="k">{{ t }}</option></select>
              <button class="b pri" :disabled="busy" @click="addPay">To'lov qo'shish</button>
            </div>
            <p class="muted sm">Qisman to'lov istalgan summada kiritiladi; qoldiq: <b class="num">{{ sum(left) }}</b></p>
          </section>
        </div>
        <div class="r">
          <section class="card">
            <h3>Mijoz</h3>
            <p><b>{{ d.customer.name || '—' }}</b></p>
            <a v-if="d.customer.tel" :href="`tel:${d.customer.tel}`" class="num lnk">{{ d.customer.phone }}</a>
            <span v-else class="num">{{ d.customer.phone }}</span>
            <p v-if="d.order.note" class="muted">{{ d.order.note }}</p>
          </section>
          <section class="card">
            <h3>Yetkazish</h3>
            <p>{{ DELIVERY[d.order.delivery] }} · {{ PAY_PLAN[d.order.paymentPlan] || d.order.paymentPlan }}</p>
            <p v-if="d.order.address?.street" class="muted">{{ d.order.address.city }}, {{ d.order.address.street }}<template v-if="d.order.address.note"> · {{ d.order.address.note }}</template></p>
            <p v-if="d.order.address?.branch" class="muted">Filial: {{ d.order.address.branch }}</p>
            <template v-if="d.order.delivery === 'bts'">
              <label class="f">BTS trek raqami<input v-model="tracking" class="in"></label>
              <button class="b" :disabled="busy" @click="saveTracking">Saqlash</button>
              <p class="muted sm">BTS integratsiyasi ulanganda holatlar avtomatik yangilanadi.</p>
            </template>
          </section>
          <section class="card">
            <h3>Tarix</h3>
            <div v-for="h in d.history" :key="h.id" class="hl">
              <span class="muted">{{ dt(h.createdAt) }}</span>
              <span>{{ ACT_KIND[h.kind] || h.kind }}<template v-if="h.data?.to">: {{ ORDER_STATUS[h.data.to]?.t }}</template><template v-if="h.kind === 'payment'">: {{ sum(h.data.amount) }}</template></span>
              <span class="muted">{{ h.staff || 'sayt' }}</span>
            </div>
          </section>
        </div>
      </div>
    </template>
    <p v-if="err" class="err">{{ err }}</p>
  </div>
</template>

<style scoped>
.back { display: inline-block; margin-bottom: 10px; }
.top { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
.top h1 { margin: 0; }
.cols { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 16px; align-items: start; }
.l, .r { display: grid; gap: 16px; }
.card { display: grid; gap: 8px; }
h3 { font-family: var(--f-ui); font-size: 15px; font-weight: 700; margin: 0; }
.card p { margin: 0; }
.ln { display: flex; justify-content: space-between; gap: 12px; }
.tot { border-top: 1px solid var(--a-line); padding-top: 8px; }
.bar { height: 6px; background: #ECEEF2; border-radius: 3px; overflow: hidden; }
.bar span { display: block; height: 100%; background: #2E6B52; }
.pay { display: grid; grid-template-columns: 1fr 1fr auto; gap: 6px; }
.sm { font-size: 12.5px; }
.lnk { color: var(--a-acc); font-weight: 600; }
.hl { display: grid; grid-template-columns: 90px minmax(0, 1fr) auto; gap: 8px; font-size: 13px; }
@media (max-width: 860px) {
  .cols { grid-template-columns: 1fr; }
  .pay { grid-template-columns: 1fr 1fr; }
  .pay .b { grid-column: 1 / -1; }
}
</style>
