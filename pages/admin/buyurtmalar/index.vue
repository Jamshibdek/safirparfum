<script setup lang="ts">
import { ORDER_STATUS, DELIVERY, PAY_PLAN, sum, dt } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api } = useAdmin()
const status = ref('all')
const q = ref('')
const data = ref<any>(null)
async function refresh() { try { data.value = await api('/api/admin/orders', { query: { status: status.value, q: q.value || undefined } }) } catch { /* */ } }
watch(status, refresh)
let deb: ReturnType<typeof setTimeout> | undefined
watch(q, () => { clearTimeout(deb); deb = setTimeout(refresh, 300) })
onMounted(refresh)
const total = computed(() => Object.values(data.value?.counts ?? {}).reduce((a: number, b: any) => a + b, 0))
</script>

<template>
  <div>
    <h1>Buyurtmalar</h1>
    <div class="tabs">
      <button :class="{ on: status === 'all' }" @click="status = 'all'">Hammasi {{ total }}</button>
      <button v-for="(s, k) in ORDER_STATUS" :key="k" :class="{ on: status === k }" @click="status = k">{{ s.t }} {{ data?.counts?.[k] ?? 0 }}</button>
    </div>
    <input v-model="q" class="in srch" placeholder="Raqam, ism yoki telefon…">
    <table class="t resp">
      <thead><tr><th>№</th><th>Mijoz</th><th>Holat</th><th>Summa</th><th>To'landi</th><th>Yetkazish</th><th>Operator</th><th>Sana</th></tr></thead>
      <tbody>
        <tr v-for="o in data?.items" :key="o.id" class="click" @click="navigateTo(`/admin/buyurtmalar/${o.id}`)">
          <td><b>#{{ o.number }}</b></td>
          <td>{{ o.name || '—' }}<br><small class="num muted">{{ o.phone }}</small></td>
          <td><span class="tag" :class="ORDER_STATUS[o.status]?.c">{{ ORDER_STATUS[o.status]?.t }}</span></td>
          <td class="num">{{ sum(o.total) }}</td>
          <td class="num" :class="{ muted: o.paid >= o.total }">{{ o.paid >= o.total ? "to'liq" : sum(o.paid) }}</td>
          <td class="muted">{{ DELIVERY[o.delivery] }} · {{ PAY_PLAN[o.paymentPlan] || o.paymentPlan }}</td>
          <td class="muted">{{ o.operator || '—' }}</td>
          <td class="muted">{{ dt(o.createdAt) }}</td>
        </tr>
      </tbody>
    </table>
    <p v-if="data && !data.items.length" class="empty">Topilmadi</p>
  </div>
</template>

<style scoped>
.srch { max-width: 360px; margin-bottom: 12px; }
</style>
