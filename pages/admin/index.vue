<script setup lang="ts">
// Kirish / birinchi admin yaratish
defineI18nRoute(false)
definePageMeta({ layout: false })
useHead({ title: 'Sefir CRM — kirish', meta: [{ name: 'robots', content: 'noindex, nofollow' }] })
const { me, load } = useAdmin()
const state = ref<'loading' | 'login' | 'setup' | 'nodb'>('loading')
const f = reactive({ name: '', login: '', password: '' })
const err = ref('')
const busy = ref(false)
onMounted(async () => {
  try {
    const r = await load()
    if (r.staff) return navigateTo('/admin/navbat')
    state.value = !r.dbReady ? 'nodb' : r.needsSetup ? 'setup' : 'login'
  } catch { state.value = 'nodb' }
})
async function submit() {
  err.value = ''; busy.value = true
  try {
    const url = state.value === 'setup' ? '/api/admin/auth/setup' : '/api/admin/auth/login'
    me.value = await $fetch(url, { method: 'POST', body: f })
    await navigateTo('/admin/navbat')
  } catch (e: any) {
    const m = e?.data?.statusMessage || ''
    err.value = m === 'Invalid credentials' ? "Login yoki parol noto'g'ri" : state.value === 'setup' ? "Ism, login va kamida 8 belgili parol kiriting" : 'Xatolik, qayta urinib ko\'ring'
  } finally { busy.value = false }
}
</script>

<template>
  <div class="auth">
    <form class="box" @submit.prevent="submit">
      <div class="lg"><span class="s">S</span> Sefir <b>CRM</b></div>
      <p v-if="state === 'loading'" class="mut">Yuklanmoqda…</p>
      <p v-else-if="state === 'nodb'" class="mut">Baza hali ulanmagan. Administrator <code>DATABASE_URL</code> ni sozlashi kerak.</p>
      <template v-else>
        <h1>{{ state === 'setup' ? 'Birinchi administratorni yarating' : 'Tizimga kirish' }}</h1>
        <label v-if="state === 'setup'">Ism<input v-model="f.name" autocomplete="name" required></label>
        <label>Login<input v-model="f.login" autocomplete="username" autocapitalize="off" required></label>
        <label>Parol<input v-model="f.password" type="password" :autocomplete="state === 'setup' ? 'new-password' : 'current-password'" required></label>
        <p v-if="err" class="er">{{ err }}</p>
        <button :disabled="busy">{{ state === 'setup' ? 'Yaratish va kirish' : 'Kirish' }}</button>
      </template>
    </form>
  </div>
</template>

<style scoped>
.auth { min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; background: #0B1631; padding: 16px; font-family: var(--f-ui); }
.box { width: 100%; max-width: 360px; background: #fff; border-radius: 18px; padding: 28px 24px; display: grid; gap: 14px; }
.lg { display: flex; align-items: center; gap: 10px; font-size: 17px; color: #14213D; }
.s { width: 32px; height: 32px; border-radius: 9px; background: #F3B802; display: grid; place-items: center; font-weight: 800; color: #0B1631; }
h1 { font-size: 19px; font-family: var(--f-ui); font-weight: 700; margin: 4px 0 0; }
label { display: grid; gap: 4px; font-size: 13px; font-weight: 600; color: #3A4560; }
input { height: 44px; border: 1px solid #D9DCE3; border-radius: 10px; padding: 0 12px; font: inherit; font-size: 15px; }
button { height: 46px; border: 0; border-radius: 10px; background: #1E3F8A; color: #fff; font-weight: 700; font-size: 15px; }
button:disabled { opacity: .6; }
.er { color: #B3261E; font-size: 13px; margin: 0; }
.mut { color: #6B7286; margin: 0; }
</style>
