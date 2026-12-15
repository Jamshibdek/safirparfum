<script setup lang="ts">
// Operator ekrani: kimga hozir qo'ng'iroq qilish kerak [T1–T4]
import { LEAD_STATUS, LEAD_SOURCE, sum, dt } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api, me } = useAdmin()
const route = useRoute()
const router = useRouter()
const data = ref<any>(null)
const stats = ref<any>(null)
const sel = computed(() => (route.query.lead ? Number(route.query.lead) : null))
async function refresh() {
  try { [data.value, stats.value] = await Promise.all([api('/api/admin/queue'), api('/api/admin/stats')]) } catch { /* 401 → login */ }
}
function pick(id: number | null) { router.replace({ query: id ? { lead: id } : {} }) }
let t: ReturnType<typeof setInterval> | undefined
onMounted(() => { refresh(); t = setInterval(refresh, 60_000) })
onBeforeUnmount(() => clearInterval(t))
</script>

<template>
  <div class="nv" :class="{ has: sel }">
    <div class="list">
      <h1>Navbat <span v-if="data" class="muted">· {{ data.items.length }}</span></h1>
      <div v-if="stats" class="kpi">
        <div class="card"><small class="muted">Bugungi so'rovlar</small><b>{{ stats.leadsToday }}</b></div>
        <div class="card"><small class="muted">Bugungi buyurtmalar</small><b>{{ stats.ordersToday }}</b></div>
        <div v-if="me?.role === 'admin'" class="card"><small class="muted">Bugungi summa</small><b class="num">{{ sum(stats.revenueToday) }}</b></div>
        <div class="card"><small class="muted">To'lanmagan</small><b>{{ stats.unpaidOrders }}</b></div>
      </div>
      <p v-if="data && !data.items.length" class="empty card">Hozircha qo'ng'iroq qilinadigan so'rov yo'q 🎉</p>
      <button v-for="l in data?.items" :key="l.id" class="it card" :class="{ on: sel === l.id }" @click="pick(l.id)">
        <div class="r1"><b>{{ l.name || 'Ismi yo\'q' }}</b><span class="tag" :class="LEAD_STATUS[l.status]?.c">{{ LEAD_STATUS[l.status]?.t }}</span></div>
        <div class="r2 num">{{ l.phone }}</div>
        <div class="r3 muted">
          <span>{{ LEAD_SOURCE[l.source] || l.source }}</span>
          <span v-if="l.orderNumber">#{{ l.orderNumber }} · {{ sum(l.orderTotal) }}</span>
          <span v-if="l.status === 'callback'">⏰ {{ dt(l.callbackAt) }}</span>
          <span v-else>{{ dt(l.createdAt) }}</span>
        </div>
      </button>
      <div v-if="data?.upcoming?.length" class="up">
        <b>Keyingi qayta qo'ng'iroqlar</b>
        <button v-for="u in data.upcoming" :key="u.id" class="ul" @click="pick(u.id)"><span>{{ u.name || 'Mijoz' }}</span><span class="muted">{{ dt(u.callbackAt) }}</span></button>
      </div>
    </div>
    <div v-if="sel" class="panel card">
      <AdminLeadPanel :id="sel" @close="pick(null)" @changed="refresh" />
    </div>
    <div v-else class="panel ph muted">Chap tomondan so'rovni tanlang</div>
  </div>
</template>

<style scoped>
.nv { display: grid; grid-template-columns: minmax(0, 380px) minmax(0, 1fr); gap: 20px; align-items: start; }
.list { display: grid; gap: 8px; }
.kpi { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-bottom: 6px; }
.kpi .card { padding: 10px 12px; display: grid; gap: 2px; }
.kpi b { font-size: 17px; overflow-wrap: anywhere; }
.it { text-align: left; display: grid; gap: 4px; cursor: pointer; padding: 12px 14px; }
.it.on { border-color: var(--a-acc); box-shadow: inset 0 0 0 1px var(--a-acc); }
.r1 { display: flex; justify-content: space-between; gap: 8px; }
.r3 { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 12.5px; }
.up { display: grid; gap: 4px; margin-top: 10px; }
.ul { display: flex; justify-content: space-between; background: none; border: 0; border-bottom: 1px solid var(--a-line); padding: 8px 2px; color: inherit; font: inherit; }
.panel { position: sticky; top: 16px; max-height: calc(100vh - 32px); overflow: auto; }
.ph { display: grid; place-items: center; min-height: 240px; border: 1px dashed var(--a-line); border-radius: 14px; }
@media (max-width: 860px) {
  .nv { grid-template-columns: 1fr; }
  .ph { display: none; }
  .nv.has .list { display: none; }
  .panel { position: static; max-height: none; }
}
</style>
