<script setup lang="ts">
// Promokodlar [T9]: bitta telefon raqamiga bir marta. Foiz yoki summa, minimal buyurtma, muddat, umumiy limit.
import { sum, dt } from '~/utils/crm-labels'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api } = useAdmin()
type Row = { id: number; code: string; type: string; value: number; minTotal: number; maxUses: number | null; startsAt: string | null; endsAt: string | null; active: boolean; uses: number }
const rows = ref<Row[]>([])
const err = ref('')
const blank = () => ({ code: '', type: 'percent', value: 10, minTotal: 0, maxUses: null as number | null, startsAt: '', endsAt: '' })
const f = reactive(blank())
const edit = ref<number | null>(null)
const day = (s: string | null) => (s ? s.slice(0, 10) : '')

async function refresh() { try { rows.value = await api<Row[]>('/api/admin/catalog/promocodes') } catch (e: any) { err.value = e.message } }
onMounted(refresh)
function open(r?: Row) {
  edit.value = r ? r.id : 0
  Object.assign(f, r ? { code: r.code, type: r.type, value: r.value, minTotal: r.minTotal, maxUses: r.maxUses, startsAt: day(r.startsAt), endsAt: day(r.endsAt) } : blank())
}
const msg = (m: string) => m === 'Duplicate' ? 'Bunday kod bor' : m.startsWith('code') ? 'Kod kamida 3 belgi (lotin harf, raqam)' : m.startsWith('value') ? "Qiymatni to'g'ri kiriting (foiz 1–90)" : m
async function save() {
  err.value = ''
  const body = { ...f, startsAt: f.startsAt || null, endsAt: f.endsAt ? `${f.endsAt}T23:59:59` : null }
  try {
    if (edit.value) await api(`/api/admin/catalog/promocodes/${edit.value}`, { method: 'PATCH', body })
    else await api('/api/admin/catalog/promocodes', { method: 'POST', body })
    edit.value = null; await refresh()
  } catch (e: any) { err.value = msg(e.message) }
}
async function toggle(r: Row) { await api(`/api/admin/catalog/promocodes/${r.id}`, { method: 'PATCH', body: { active: !r.active } }); await refresh() }
async function del(r: Row) {
  if (!confirm(`${r.code} o'chirilsinmi?`)) return
  await api(`/api/admin/catalog/promocodes/${r.id}`, { method: 'DELETE' }); await refresh()
}
const state = (r: Row) => {
  const now = Date.now()
  if (!r.active) return ['gray', "O'chiq"]
  if (r.endsAt && new Date(r.endsAt).getTime() < now) return ['red', 'Muddati tugagan']
  if (r.startsAt && new Date(r.startsAt).getTime() > now) return ['amber', 'Hali boshlanmagan']
  if (r.maxUses && r.uses >= r.maxUses) return ['red', 'Limit tugagan']
  return ['green', 'Ishlayapti']
}
</script>

<template>
  <div class="pk">
    <h1>Katalog</h1>
    <AdminCatTabs />
    <div class="row"><button class="b pri" @click="open()">+ Yangi promokod</button><span class="muted sm">Har bir promokod bitta telefon raqamiga faqat bir marta ishlaydi.</span></div>

    <section v-if="edit !== null" class="card fm">
      <h3>{{ edit ? 'Promokodni tahrirlash' : 'Yangi promokod' }}</h3>
      <div class="g">
        <label class="f">Kod<input v-model="f.code" class="in up" placeholder="BAHOR15"></label>
        <label class="f">Turi<select v-model="f.type" class="in"><option value="percent">Foiz (%)</option><option value="amount">Summa (so'm)</option></select></label>
        <label class="f">Chegirma {{ f.type === 'percent' ? '(%)' : "(so'm)" }}<input v-model.number="f.value" type="number" min="1" class="in"></label>
        <label class="f">Minimal buyurtma (so'm)<input v-model.number="f.minTotal" type="number" min="0" step="1000" class="in"></label>
        <label class="f">Umumiy limit (bo'sh = cheksiz)<input v-model.number="f.maxUses" type="number" min="0" class="in"></label>
        <label class="f">Boshlanishi<input v-model="f.startsAt" type="date" class="in"></label>
        <label class="f">Tugashi<input v-model="f.endsAt" type="date" class="in"></label>
      </div>
      <div class="row"><button class="b pri" @click="save">Saqlash</button><button class="b" @click="edit = null">Bekor</button></div>
    </section>
    <p v-if="err" class="err">{{ err }}</p>

    <table class="t">
      <thead><tr><th>Kod</th><th>Chegirma</th><th>Shart</th><th>Ishlatilgan</th><th>Holat</th><th /></tr></thead>
      <tbody>
        <tr v-for="r in rows" :key="r.id">
          <td><b class="num">{{ r.code }}</b></td>
          <td class="num">{{ r.type === 'percent' ? `${r.value}%` : sum(r.value) }}</td>
          <td class="sm"><span v-if="r.minTotal">{{ sum(r.minTotal) }} dan</span><span v-else class="muted">—</span><br><span v-if="r.endsAt" class="muted">{{ dt(r.endsAt) }} gacha</span></td>
          <td class="num">{{ r.uses }}<span v-if="r.maxUses" class="muted"> / {{ r.maxUses }}</span></td>
          <td><button class="tag" :class="state(r)[0]" @click="toggle(r)">{{ state(r)[1] }}</button></td>
          <td class="ac"><button class="b sm" @click="open(r)">Tahrir</button><button class="b sm bad" @click="del(r)">O'chirish</button></td>
        </tr>
        <tr v-if="!rows.length"><td colspan="6" class="empty">Promokod yo'q</td></tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.pk { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; }
.pk h1 { margin: 0; }
.fm { display: grid; gap: 10px; max-width: 820px; }
h3 { font-family: var(--f-ui); font-size: 15px; font-weight: 700; margin: 0; }
.g { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; }
.up { text-transform: uppercase; }
.sm { font-size: 12.5px; }
.tag { border: 0; cursor: pointer; }
.ac { display: flex; gap: 6px; justify-content: flex-end; }
.b.sm { min-height: 30px; padding: 0 10px; font-size: 12.5px; }
@media (max-width: 640px) {
  table.t thead { display: none; }
  table.t, table.t tbody, table.t tr, table.t td { display: block; }
  table.t tr { border-bottom: 1px solid var(--a-line); padding: 8px 0; }
  table.t td { border: 0; padding: 3px 12px; }
  .ac { justify-content: flex-start; }
}
</style>
