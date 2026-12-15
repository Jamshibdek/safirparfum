<script setup lang="ts">
// Atir tanlash (qidiruv bilan) — naborlar va aksiyalar uchun
const props = defineProps<{ products: { id: number; name: string; brand: string }[]; exclude?: number[] }>()
const emit = defineEmits<{ pick: [id: number] }>()
const q = ref('')
const hits = computed(() => {
  const s = q.value.trim().toLowerCase()
  if (!s) return []
  return props.products.filter(p => !props.exclude?.includes(p.id) && p.name.toLowerCase().includes(s)).slice(0, 8)
})
function pick(id: number) { emit('pick', id); q.value = '' }
</script>

<template>
  <div class="pp">
    <input v-model="q" class="in" placeholder="Atir nomini yozing…">
    <div v-if="hits.length" class="dd">
      <button v-for="p in hits" :key="p.id" type="button" @click="pick(p.id)">{{ p.name }}</button>
    </div>
  </div>
</template>

<style scoped>
.pp { position: relative; }
.dd { position: absolute; left: 0; right: 0; top: calc(100% + 4px); z-index: 20; background: #fff; border: 1px solid var(--a-line); border-radius: 10px; box-shadow: 0 12px 30px -12px rgba(0,0,0,.25); display: grid; max-height: 280px; overflow: auto; }
.dd button { text-align: left; padding: 9px 12px; border: 0; background: none; font: inherit; color: var(--a-ink); }
.dd button:hover { background: #F3F4F7; }
</style>
