<script setup lang="ts">
// Mijozlar bazasi [T8]
import { sum, dt } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api } = useAdmin()
const q = ref('')
const rows = ref<any[] | null>(null)
async function refresh() { try { rows.value = await api('/api/admin/customers', { query: { q: q.value || undefined } }) } catch { /* */ } }
let deb: ReturnType<typeof setTimeout> | undefined
watch(q, () => { clearTimeout(deb); deb = setTimeout(refresh, 300) })
onMounted(refresh)
</script>

<template>
  <div>
    <h1>Mijozlar <span v-if="rows" class="muted">· {{ rows.length }}</span></h1>
    <input v-model="q" class="in srch" placeholder="Ism yoki telefon…">
    <table class="t resp">
      <thead><tr><th>Ism</th><th>Telefon</th><th>Shahar</th><th>Buyurtmalar</th><th>Xarid (yopilgan)</th><th>Qo'shilgan</th></tr></thead>
      <tbody>
        <tr v-for="c in rows" :key="c.id"><td><b>{{ c.name || '—' }}</b></td><td class="num">{{ c.phone }}</td><td class="muted">{{ c.city || '—' }}</td><td>{{ c.orders }}</td><td class="num">{{ sum(c.spent) }}</td><td class="muted">{{ dt(c.createdAt) }}</td></tr>
      </tbody>
    </table>
    <p v-if="rows && !rows.length" class="empty">Topilmadi</p>
  </div>
</template>

<style scoped>
.srch { max-width: 360px; margin-bottom: 12px; }
</style>
