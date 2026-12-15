<script setup lang="ts">
// Sozlamalar (faqat admin)
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api, me } = useAdmin()
const s = ref<any>(null)
const msg = ref('')
onMounted(async () => { try { s.value = await api('/api/admin/settings') } catch { /* */ } })
async function save() {
  msg.value = ''
  try { s.value = await api('/api/admin/settings', { method: 'PUT', body: s.value }); msg.value = 'Saqlandi' } catch (e: any) { msg.value = e.message }
}
</script>

<template>
  <div>
    <h1>Sozlamalar</h1>
    <p v-if="me?.role !== 'admin'" class="muted">Faqat admin uchun.</p>
    <section v-else-if="s" class="card st">
      <label class="ck">
        <input v-model="s.mask_phone_for_operators" type="checkbox">
        <span><b>Mijoz raqamini operatorlardan yashirish</b><br><small class="muted">Yoqilsa, operator raqamning faqat boshi va oxirini ko'radi va CRM'dan to'g'ridan-to'g'ri qo'ng'iroq qila olmaydi. Bu masala mijoz bilan hali kelishilmagan (5-band), shuning uchun hozircha o'chiq turadi. To'liq ishlashi uchun keyinroq IP-telefoniya ulanadi.</small></span>
      </label>
      <label class="f">"Ko'tarmadi" bo'lgan so'rov necha daqiqadan keyin navbatga qaytsin
        <input v-model.number="s.no_answer_retry_minutes" type="number" min="5" step="5" class="in w">
      </label>
      <div class="row"><button class="b pri" @click="save">Saqlash</button><span class="muted">{{ msg }}</span></div>
    </section>
  </div>
</template>

<style scoped>
.st { display: grid; gap: 16px; max-width: 640px; }
.ck { display: flex; gap: 10px; align-items: flex-start; }
.ck input { margin-top: 4px; width: 18px; height: 18px; }
.w { max-width: 160px; }
</style>
