<script setup lang="ts">
// Barcha so'rovlar: holat bo'yicha filtr va qidiruv
import { LEAD_STATUS, LEAD_SOURCE, REJECT_REASON, dt } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api } = useAdmin()
const status = ref('all')
const q = ref('')
const data = ref<any>(null)
const sel = ref<number | null>(null)
async function refresh() { try { data.value = await api('/api/admin/leads', { query: { status: status.value, q: q.value || undefined } }) } catch { /* */ } }
watch(status, refresh)
let deb: ReturnType<typeof setTimeout> | undefined
watch(q, () => { clearTimeout(deb); deb = setTimeout(refresh, 300) })
onMounted(refresh)
const total = computed(() => Object.values(data.value?.counts ?? {}).reduce((a: number, b: any) => a + b, 0))
</script>

<template>
  <div>
    <h1>So'rovlar</h1>
    <div class="tabs">
      <button :class="{ on: status === 'all' }" @click="status = 'all'">Hammasi {{ total }}</button>
      <button v-for="(s, k) in LEAD_STATUS" :key="k" :class="{ on: status === k }" @click="status = k">{{ s.t }} {{ data?.counts?.[k] ?? 0 }}</button>
    </div>
    <input v-model="q" class="in srch" placeholder="Ism yoki telefon bo'yicha qidirish…">
    <div v-if="sel" class="card pan"><AdminLeadPanel :id="sel" @close="sel = null" @changed="refresh" /></div>
    <table v-else class="t resp">
      <thead><tr><th>Mijoz</th><th>Telefon</th><th>Holat</th><th>Manba</th><th>Operator</th><th>Sana</th></tr></thead>
      <tbody>
        <tr v-for="l in data?.items" :key="l.id" class="click" @click="sel = l.id">
          <td><b>{{ l.name || '—' }}</b></td>
          <td class="num">{{ l.phone }}</td>
          <td><span class="tag" :class="LEAD_STATUS[l.status]?.c">{{ LEAD_STATUS[l.status]?.t }}</span><small v-if="l.rejectReason" class="muted"> {{ REJECT_REASON[l.rejectReason] }}</small></td>
          <td class="muted">{{ LEAD_SOURCE[l.source] || l.source }}<template v-if="l.orderNumber"> · #{{ l.orderNumber }}</template></td>
          <td class="muted">{{ l.operator || '—' }}</td>
          <td class="muted">{{ dt(l.createdAt) }}</td>
        </tr>
      </tbody>
    </table>
    <p v-if="data && !data.items.length" class="empty">Topilmadi</p>
  </div>
</template>

<style scoped>
.srch { max-width: 360px; margin-bottom: 12px; }
.pan { max-width: 640px; }
</style>
