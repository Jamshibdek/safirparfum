<script setup lang="ts">
// Xodimlar (faqat admin): qo'shish, rol, komissiya [T6], bloklash
import { sum } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api, me } = useAdmin()
const rows = ref<any[]>([])
const comm = ref<any[]>([])
const month = ref(new Date().toISOString().slice(0, 7))
const f = reactive({ name: '', login: '', password: '', role: 'operator', phone: '' })
const err = ref('')
const busy = ref(false)
async function refresh() {
  try { [rows.value, comm.value] = await Promise.all([api('/api/admin/staff'), api('/api/admin/commissions', { query: { month: month.value } })]) } catch (e: any) { err.value = e.message }
}
watch(month, refresh)
onMounted(refresh)
async function add() {
  err.value = ''; busy.value = true
  try { await api('/api/admin/staff', { method: 'POST', body: f }); Object.assign(f, { name: '', login: '', password: '', phone: '' }); await refresh() } catch (e: any) { err.value = e.message === 'Login taken' ? 'Bu login band' : 'Ism, login va kamida 8 belgili parol kiriting' } finally { busy.value = false }
}
async function patch(id: number, body: Record<string, unknown>) {
  err.value = ''
  try { await api(`/api/admin/staff/${id}`, { method: 'PATCH', body }); await refresh() } catch (e: any) { err.value = e.message }
}
function setComm(s: any, type: string, value: string) {
  const v = Number(value)
  patch(s.id, { commission: v > 0 ? { type, value: v } : null })
}
function resetPw(s: any) {
  const pw = prompt(`${s.name} uchun yangi parol (kamida 8 belgi):`)
  if (pw) patch(s.id, { password: pw })
}
</script>

<template>
  <div class="st">
    <h1>Xodimlar</h1>
    <p v-if="me?.role !== 'admin'" class="muted">Faqat admin uchun.</p>
    <template v-else>
      <table class="t resp">
        <thead><tr><th>Ism</th><th>Login</th><th>Rol</th><th>Komissiya (har yopilgan buyurtmadan)</th><th>Holat</th><th /></tr></thead>
        <tbody>
          <tr v-for="s in rows" :key="s.id">
            <td><b>{{ s.name }}</b><br><small class="muted">{{ s.phone }}</small></td>
            <td>{{ s.login }}</td>
            <td><select class="in sm" :value="s.role" :disabled="s.id === me?.id" @change="patch(s.id, { role: ($event.target as HTMLSelectElement).value })"><option value="operator">Operator</option><option value="admin">Admin</option></select></td>
            <td>
              <div class="cm">
                <input class="in sm" type="number" min="0" :value="s.commission?.value ?? ''" placeholder="0" @change="setComm(s, s.commission?.type || 'percent', ($event.target as HTMLInputElement).value)">
                <select class="in sm" :value="s.commission?.type || 'percent'" @change="setComm(s, ($event.target as HTMLSelectElement).value, String(s.commission?.value ?? 0))"><option value="percent">%</option><option value="fixed">so'm</option></select>
              </div>
            </td>
            <td><button class="b" :class="{ bad: s.active }" :disabled="s.id === me?.id" @click="patch(s.id, { active: !s.active })">{{ s.active ? 'Bloklash' : 'Faollashtirish' }}</button></td>
            <td><button class="b" @click="resetPw(s)">Parol</button></td>
          </tr>
        </tbody>
      </table>

      <section class="card add">
        <h3>Yangi xodim</h3>
        <div class="g">
          <label class="f">Ism<input v-model="f.name" class="in"></label>
          <label class="f">Telefon<input v-model="f.phone" class="in"></label>
          <label class="f">Login<input v-model="f.login" class="in" autocapitalize="off"></label>
          <label class="f">Parol (8+)<input v-model="f.password" class="in" type="text"></label>
          <label class="f">Rol<select v-model="f.role" class="in"><option value="operator">Operator</option><option value="admin">Admin</option></select></label>
        </div>
        <button class="b pri" :disabled="busy" @click="add">Qo'shish</button>
      </section>

      <section class="card add">
        <div class="row"><h3>Oylik (komissiya)</h3><input v-model="month" type="month" class="in sm mo"></div>
        <p v-if="!comm.length" class="muted">Bu oyda yopilgan buyurtma yo'q.</p>
        <div v-for="c in comm" :key="c.staffId" class="row sp"><span>{{ c.name }} · {{ c.orders }} ta buyurtma</span><b class="num">{{ sum(c.amount) }}</b></div>
        <p class="muted sm">Komissiya buyurtma yetkazilib, puli to'liq tushganda (holat "Yopildi") hisoblanadi.</p>
      </section>
      <p v-if="err" class="err">{{ err }}</p>
    </template>
  </div>
</template>

<style scoped>
.st { display: grid; gap: 16px; }
.st h1 { margin: 0; }
.cm { display: flex; gap: 6px; }
.cm .in { width: 90px; }
.add { display: grid; gap: 10px; max-width: 760px; }
h3 { font-family: var(--f-ui); font-size: 15px; font-weight: 700; margin: 0; }
.g { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 8px; }
.mo { width: auto; }
.sp { justify-content: space-between; }
.sm { font-size: 12.5px; }
.in.sm { min-height: 34px; padding: 4px 8px; }
</style>
