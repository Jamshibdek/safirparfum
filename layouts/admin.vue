<script setup lang="ts">
// CRM / admin panel karkasi: chap menyu (telefonda pastki panel), qayta qo'ng'iroq eslatmalari [T4].
import { dt } from '~/utils/crm-labels'

const { me, api, load, logout } = useAdmin()
const demo = useState('adm-demo', () => false)
const route = useRoute()
useHead({ title: 'Sefir CRM', meta: [{ name: 'robots', content: 'noindex, nofollow' }], htmlAttrs: { class: 'adm-html' } })

const nav = computed(() => [
  { to: '/admin/navbat', t: 'Navbat', i: 'phone' },
  { to: '/admin/sorovlar', t: "So'rovlar", i: 'list' },
  { to: '/admin/buyurtmalar', t: 'Buyurtmalar', i: 'bag' },
  { to: '/admin/mijozlar', t: 'Mijozlar', i: 'user' },
  ...(me.value?.role === 'admin'
    ? [{ to: '/admin/katalog', t: 'Katalog', i: 'box' }, { to: '/admin/xodimlar', t: 'Xodimlar', i: 'users' }, { to: '/admin/sozlamalar', t: 'Sozlamalar', i: 'gear' }]
    : [{ to: '/admin/oylik', t: 'Oyligim', i: 'coin' }])
])

// eslatmalar: har 30 soniyada vaqti kelgan qayta qo'ng'iroqlar
type Rem = { id: number; name: string | null; callbackAt: string; note: string | null }
const reminders = ref<Rem[]>([])
let timer: ReturnType<typeof setInterval> | undefined
function beep() {
  try {
    const ctx = new AudioContext(); const o = ctx.createOscillator(); const g = ctx.createGain()
    o.frequency.value = 880; o.connect(g); g.connect(ctx.destination); g.gain.setValueAtTime(0.15, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6); o.start(); o.stop(ctx.currentTime + 0.6)
  } catch { /* ovoz bloklangan */ }
}
async function poll() {
  if (!me.value) return
  try {
    const due = await api<Rem[]>('/api/admin/reminders')
    if (!due.length) return
    reminders.value = [...due, ...reminders.value].slice(0, 5)
    beep()
    if ('Notification' in window && Notification.permission === 'granted') {
      for (const d of due) new Notification("Qayta qo'ng'iroq vaqti", { body: `${d.name || 'Mijoz'} — ${dt(d.callbackAt)}`, tag: `cb-${d.id}` })
    }
  } catch { /* tarmoq */ }
}
onMounted(async () => {
  const r = await load(); demo.value = !!(r as any).demo
  if (!r.staff) return navigateTo('/admin')
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {})
  poll(); timer = setInterval(poll, 30_000)
})
onBeforeUnmount(() => clearInterval(timer))
function openRem(r: Rem) { reminders.value = reminders.value.filter(x => x.id !== r.id); navigateTo(`/admin/navbat?lead=${r.id}`) }
</script>

<template>
  <div class="adm">
    <aside class="side">
      <NuxtLink to="/admin/navbat" class="brand"><span class="s">S</span><span>Sefir <b>CRM</b></span></NuxtLink>
      <nav>
        <NuxtLink v-for="n in nav" :key="n.to" :to="n.to" class="nl" :class="{ on: route.path.startsWith(n.to) }">
          <AdminIcon :name="n.i" /><span>{{ n.t }}</span>
        </NuxtLink>
      </nav>
      <div v-if="me" class="who">
        <span class="nm">{{ me.name }}</span><span class="rl">{{ me.role === 'admin' ? 'Admin' : 'Operator' }}</span>
        <button class="lo" @click="logout">Chiqish</button>
      </div>
    </aside>
    <main class="main">
      <p v-if="demo" class="demo-bar">Demo rejim: ma'lumotlar namunaviy, haqiqiy baza keyin ulanadi.</p>
      <slot />
    </main>

    <div class="rems" aria-live="polite">
      <button v-for="r in reminders" :key="r.id" class="rem" @click="openRem(r)">
        <b>Qo'ng'iroq vaqti keldi</b>
        <span>{{ r.name || 'Mijoz' }} · {{ dt(r.callbackAt) }}</span>
        <small v-if="r.note">{{ r.note }}</small>
      </button>
    </div>
  </div>
</template>

<style>
/* admin panel umumiy stillari (sayt stillariga tegmaydi: hammasi .adm ichida) */
html.adm-html, html.adm-html body { background: #F3F4F7; }
.adm { --a-bg: #F3F4F7; --a-card: #fff; --a-line: #E2E5EC; --a-ink: #14213D; --a-mute: #6B7286; --a-acc: #1E3F8A;
  display: grid; grid-template-columns: 220px minmax(0, 1fr); min-height: 100vh; min-height: 100dvh; color: var(--a-ink); font-family: var(--f-ui); font-size: 14px; }
.adm .side { position: sticky; top: 0; height: 100vh; height: 100dvh; background: #0B1631; color: #DDE3F0; display: flex; flex-direction: column; padding: 18px 12px; gap: 18px; }
.adm .brand { display: flex; align-items: center; gap: 10px; color: #fff; font-size: 16px; padding: 0 8px; }
.adm .brand .s { width: 30px; height: 30px; border-radius: 8px; background: #F3B802; color: #0B1631; display: grid; place-items: center; font-weight: 800; }
.adm .side nav { display: grid; gap: 2px; }
.adm .nl { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; color: #C5CEE2; font-weight: 500; }
.adm .nl:hover { background: rgba(255,255,255,.06); }
.adm .nl.on { background: rgba(255,255,255,.12); color: #fff; }
.adm .who { margin-top: auto; display: grid; gap: 2px; padding: 12px; border-top: 1px solid rgba(255,255,255,.1); }
.adm .who .nm { color: #fff; font-weight: 600; }
.adm .who .rl { font-size: 12px; color: #8E9AB8; }
.adm .lo { justify-self: start; margin-top: 6px; background: none; border: 0; color: #F3B802; padding: 0; font-weight: 600; }
.adm .main { padding: 24px clamp(14px, 3vw, 32px) 40px; min-width: 0; }
.adm .demo-bar { margin: -8px 0 14px; font-size: 12.5px; color: #8A5A00; background: #FDF0D5; border-radius: 8px; padding: 6px 10px; }

.adm h1 { font-family: var(--f-ui); font-size: 22px; font-weight: 700; margin: 0 0 16px; }
.adm .card { background: var(--a-card); border: 1px solid var(--a-line); border-radius: 14px; padding: 16px; }
.adm .row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.adm .muted { color: var(--a-mute); }
.adm .b { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; padding: 0 14px; border-radius: 10px; border: 1px solid var(--a-line); background: #fff; color: var(--a-ink); font-weight: 600; font-size: 14px; cursor: pointer; white-space: nowrap; }
.adm .b:hover { border-color: #B9C0CF; }
.adm .b:disabled { opacity: .5; cursor: default; }
.adm .b.pri { background: var(--a-acc); border-color: var(--a-acc); color: #fff; }
.adm .b.ok { background: #2E6B52; border-color: #2E6B52; color: #fff; }
.adm .b.bad { color: #B3261E; }
.adm .b.lg { min-height: 48px; font-size: 15px; }
.adm .in, .adm select.in, .adm textarea.in { width: 100%; min-height: 40px; padding: 8px 12px; border: 1px solid var(--a-line); border-radius: 10px; background: #fff; font: inherit; color: inherit; }
.adm textarea.in { min-height: 70px; resize: vertical; }
.adm label.f { display: grid; gap: 4px; font-size: 13px; font-weight: 600; }
.adm .tag { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
.adm .tag.blue { background: #E4ECFB; color: #1E3F8A; } .adm .tag.amber { background: #FDF0D5; color: #8A5A00; }
.adm .tag.violet { background: #EEE6FB; color: #5B2DA0; } .adm .tag.green { background: #DFF1E8; color: #1F5A41; }
.adm .tag.red { background: #FBE4E2; color: #9A231C; } .adm .tag.gray { background: #ECEEF2; color: #555D70; }
.adm .tabs { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 4px; margin-bottom: 12px; }
.adm .tabs button { border: 1px solid var(--a-line); background: #fff; border-radius: 999px; padding: 6px 12px; font-weight: 600; font-size: 13px; white-space: nowrap; color: var(--a-ink); }
.adm .tabs button.on { background: var(--a-ink); color: #fff; border-color: var(--a-ink); }
.adm table.t { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid var(--a-line); border-radius: 14px; overflow: hidden; }
.adm table.t th, .adm table.t td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--a-line); vertical-align: top; }
.adm table.t th { font-size: 12px; color: var(--a-mute); font-weight: 600; background: #FAFBFC; }
.adm table.t tr.click { cursor: pointer; } .adm table.t tr.click:hover td { background: #F8F9FB; }
.adm .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
.adm .err { color: #B3261E; font-size: 13px; }
.adm .empty { padding: 32px; text-align: center; color: var(--a-mute); }

.adm .rems { position: fixed; right: 16px; bottom: 16px; display: grid; gap: 8px; z-index: 50; }
.adm .rem { text-align: left; display: grid; gap: 2px; width: 280px; padding: 12px 14px; border-radius: 12px; border: 0; background: #5B2DA0; color: #fff; box-shadow: 0 12px 30px -10px rgba(0,0,0,.4); animation: rem-in .3s ease both; }
.adm .rem small { opacity: .8; }
@keyframes rem-in { from { opacity: 0; transform: translateY(8px); } }

@media (max-width: 860px) {
  .adm { grid-template-columns: 1fr; padding-bottom: 64px; }
  .adm .side { position: fixed; top: auto; bottom: 0; left: 0; right: 0; height: auto; flex-direction: row; padding: 6px; gap: 0; z-index: 40; }
  .adm .brand, .adm .who { display: none; }
  .adm .side nav { display: flex; width: 100%; justify-content: space-around; overflow-x: auto; }
  .adm .nl { flex-direction: column; gap: 2px; padding: 6px 8px; font-size: 11px; }
  .adm .main { padding: 16px 14px 24px; }
  .adm .rems { bottom: 76px; left: 14px; right: 14px; }
  .adm .rem { width: auto; }
  .adm table.t.resp thead { display: none; }
  .adm table.t.resp, .adm table.t.resp tbody, .adm table.t.resp tr, .adm table.t.resp td { display: block; width: 100%; }
  .adm table.t.resp tr { border-bottom: 1px solid var(--a-line); padding: 8px 0; }
  .adm table.t.resp td { border: 0; padding: 3px 12px; }
}
</style>
