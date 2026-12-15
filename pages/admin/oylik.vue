<script setup lang="ts">
// Operator: o'z komissiyasi [T6]
import { sum } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api } = useAdmin()
const month = ref(new Date().toISOString().slice(0, 7))
const rows = ref<any[]>([])
async function refresh() { try { rows.value = await api('/api/admin/commissions', { query: { month: month.value } }) } catch { /* */ } }
watch(month, refresh)
onMounted(refresh)
</script>

<template>
  <div>
    <h1>Oyligim</h1>
    <section class="card st">
      <input v-model="month" type="month" class="in w">
      <p v-if="!rows.length" class="muted">Bu oyda yopilgan buyurtma yo'q.</p>
      <div v-for="c in rows" :key="c.staffId" class="row sp"><span>{{ c.orders }} ta yopilgan buyurtma</span><b class="num">{{ sum(c.amount) }}</b></div>
      <p class="muted">Komissiya buyurtma yetkazilib, puli to'liq tushganda hisoblanadi.</p>
    </section>
  </div>
</template>

<style scoped>
.st { display: grid; gap: 12px; max-width: 480px; }
.w { max-width: 200px; }
.sp { justify-content: space-between; }
</style>
