<script setup lang="ts">
// Atirni tahrirlash: hajmlar va narxlar [T18], matnlar (uz/ru), notalar, rasm va videolar [T20].
import { brands, notes as NOTES, families as FAM, seasons as SEAS } from '~/lib/catalog'
defineI18nRoute(false)
definePageMeta({ layout: 'admin' })
const { api } = useAdmin()
const route = useRoute()
const id = Number(route.params.id)
const SIZES = [10, 20, 30, 50, 100]

type V = { ml: number; price: number; oldPrice: number | null; stock: number; active: boolean }
const p = ref<any>(null)
const f = reactive({
  name: '', brand: 'safir', gender: 'unisex', active: false, sort: 0,
  tagline: { uz: '', ru: '' }, description: { uz: '', ru: '' },
  notes: { top: '', heart: '', base: '' },
  families: [] as string[], seasons: [] as string[], time: 'any', badge: '' as string, featured: false, isNew: false,
  concentration: 'EDP', longevity: 3, sillage: 3,
  images: [] as string[], videos: [] as string[],
  variants: [] as V[]
})
const newImg = ref('')
const newVid = ref('')
const err = ref('')
const ok = ref('')
const busy = ref(false)

const noteName = (k: string) => NOTES[k]?.uz ?? k
function noteKey(s: string) {
  const x = s.trim().toLowerCase()
  const hit = Object.entries(NOTES).find(([k, v]) => k === x || v.uz.toLowerCase() === x || v.ru.toLowerCase() === x)
  return hit ? hit[0] : x
}
const splitNotes = (s: string) => s.split(',').map(noteKey).filter(Boolean)

async function load() {
  try {
    const d = await api<any>(`/api/admin/catalog/products/${id}`)
    p.value = d
    const a = d.attrs ?? {}
    Object.assign(f, {
      name: d.name, brand: d.brand, gender: d.gender, active: d.active, sort: d.sort,
      tagline: { uz: a.tagline?.uz ?? '', ru: a.tagline?.ru ?? '' },
      description: { uz: d.description?.uz ?? '', ru: d.description?.ru ?? '' },
      notes: { top: (d.notes?.top ?? []).map(noteName).join(', '), heart: (d.notes?.heart ?? []).map(noteName).join(', '), base: (d.notes?.base ?? []).map(noteName).join(', ') },
      families: a.families ?? (d.family ? [d.family] : []), seasons: a.seasons ?? [], time: a.time ?? 'any', badge: a.badge ?? '',
      featured: !!a.featured, isNew: !!a.isNew, concentration: a.concentration ?? 'EDP', longevity: a.longevity ?? 3, sillage: a.sillage ?? 3,
      images: [...d.images], videos: [...d.videos],
      variants: SIZES.map(ml => {
        const v = d.variants.find((x: any) => x.ml === ml)
        return v ? { ml, price: v.price, oldPrice: v.oldPrice, stock: v.stock, active: v.active } : { ml, price: 0, oldPrice: null, stock: 0, active: false }
      })
    })
  } catch (e: any) { err.value = e.message }
}
onMounted(load)

function toggleIn(list: string[], k: string) { const i = list.indexOf(k); if (i >= 0) list.splice(i, 1); else list.push(k) }
function addMedia(list: string[], r: Ref<string>, prefix: string) {
  let v = r.value.trim().replace(/\.(webp|mp4|jpe?g|png)$/i, '').replace(/-sm$/, '')
  if (!v) return
  if (!v.startsWith('/')) v = `${prefix}${v}`
  if (!list.includes(v)) list.push(v)
  r.value = ''
}
function move(list: string[], i: number, d: number) { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]] }

const issues = computed(() => {
  const x: string[] = []
  if (!f.variants.some(v => v.active && v.price > 0)) x.push('Kamida bitta hajmga narx kiriting va yoqing')
  if (!f.images.length) x.push("Rasm yo'q — saytda chizilgan flakon ko'rinadi")
  if (!f.description.uz.trim()) x.push("O'zbekcha tavsif bo'sh")
  return x
})

async function save() {
  err.value = ''; ok.value = ''; busy.value = true
  try {
    await api(`/api/admin/catalog/products/${id}`, {
      method: 'PATCH',
      body: {
        name: f.name, brand: f.brand, gender: f.gender, active: f.active, sort: Number(f.sort),
        description: f.description, images: f.images, videos: f.videos,
        notes: { top: splitNotes(f.notes.top), heart: splitNotes(f.notes.heart), base: splitNotes(f.notes.base) },
        attrs: { tagline: f.tagline, families: f.families, seasons: f.seasons, time: f.time, badge: f.badge || null, featured: f.featured, isNew: f.isNew, concentration: f.concentration, longevity: f.longevity, sillage: f.sillage },
        variants: f.variants.map(v => ({ ...v, price: Number(v.price) || 0, oldPrice: Number(v.oldPrice) || null, stock: Number(v.stock) || 0 }))
      }
    })
    ok.value = 'Saqlandi. Saytda bir necha soniyada yangilanadi.'
    await load()
  } catch (e: any) { err.value = e.message === 'name required' ? 'Nomini kiriting' : e.message } finally { busy.value = false }
}
</script>

<template>
  <div class="pe">
    <NuxtLink to="/admin/katalog" class="bk"><AdminIcon name="back" size="16" /> Katalog</NuxtLink>
    <p v-if="!p && !err" class="muted">Yuklanmoqda…</p>
    <template v-if="p">
      <div class="hd">
        <h1>{{ f.name || 'Atir' }}</h1>
        <label class="sw"><input v-model="f.active" type="checkbox"> <span>{{ f.active ? 'Sotuvda' : 'Yashirin' }}</span></label>
        <a :href="`/product/${p.slug}`" target="_blank" class="b">Saytda ko'rish</a>
      </div>
      <ul v-if="issues.length" class="iss"><li v-for="x in issues" :key="x">{{ x }}</li></ul>

      <section class="card">
        <h3>Asosiy</h3>
        <div class="g">
          <label class="f">Nomi<input v-model="f.name" class="in"></label>
          <label class="f">Brend<select v-model="f.brand" class="in"><option v-for="b in brands" :key="b.slug" :value="b.slug">{{ b.name }}</option></select></label>
          <label class="f">Kim uchun<select v-model="f.gender" class="in"><option value="women">Ayol</option><option value="men">Erkak</option><option value="unisex">Uniseks</option></select></label>
          <label class="f">Belgi<select v-model="f.badge" class="in"><option value="">—</option><option value="top">Top</option><option value="new">Yangi</option><option value="sale">Aksiya</option></select></label>
          <label class="f">Konsentratsiya<input v-model="f.concentration" class="in"></label>
          <label class="f">Tartib (kichigi oldinda)<input v-model.number="f.sort" type="number" class="in"></label>
        </div>
        <div class="row">
          <label class="ck"><input v-model="f.featured" type="checkbox"> Bosh sahifada</label>
          <label class="ck"><input v-model="f.isNew" type="checkbox"> Yangi kolleksiyada</label>
        </div>
      </section>

      <section class="card">
        <h3>Hajm, narx va qoldiq</h3>
        <div class="vt">
          <div class="vh"><span>Hajm</span><span>Narx, so'm</span><span>Eski narx</span><span>Qoldiq</span></div>
          <div v-for="v in f.variants" :key="v.ml" class="vr" :class="{ off: !v.active }">
            <label class="ck"><input v-model="v.active" type="checkbox"> <b>{{ v.ml }} ml</b></label>
            <input v-model.number="v.price" type="number" min="0" step="1000" class="in" placeholder="0" aria-label="Narx">
            <input v-model.number="v.oldPrice" type="number" min="0" step="1000" class="in" placeholder="—" aria-label="Eski narx">
            <input v-model.number="v.stock" type="number" min="0" class="in" placeholder="0" aria-label="Qoldiq">
          </div>
        </div>
        <p class="muted sm">Belgilanmagan hajm saytda ko'rinmaydi. Eski narx kiritilsa, saytda ustidan chizilgan holda chiqadi.</p>
      </section>

      <section class="card">
        <h3>Matnlar</h3>
        <div class="g2">
          <label class="f">Qisqa shior (uz)<input v-model="f.tagline.uz" class="in"></label>
          <label class="f">Qisqa shior (ru)<input v-model="f.tagline.ru" class="in"></label>
          <label class="f">Tavsif (uz)<textarea v-model="f.description.uz" class="in" rows="5" /></label>
          <label class="f">Tavsif (ru)<textarea v-model="f.description.ru" class="in" rows="5" /></label>
        </div>
      </section>

      <section class="card">
        <h3>Hid: notalar va xarakter</h3>
        <div class="g3">
          <label class="f">Yuqori notalar<input v-model="f.notes.top" class="in" placeholder="bergamot, limon"></label>
          <label class="f">Yurak notalari<input v-model="f.notes.heart" class="in" placeholder="atirgul, yasmin"></label>
          <label class="f">Baza notalari<input v-model="f.notes.base" class="in" placeholder="vanil, mushk"></label>
        </div>
        <p class="muted sm">Vergul bilan ajrating.</p>
        <div class="f"><span>Oila</span><div class="chips"><button v-for="(v, k) in FAM" :key="k" type="button" :class="{ on: f.families.includes(k as string) }" @click="toggleIn(f.families, k as string)">{{ v.uz }}</button></div></div>
        <div class="f"><span>Fasl</span><div class="chips"><button v-for="(v, k) in SEAS" :key="k" type="button" :class="{ on: f.seasons.includes(k as string) }" @click="toggleIn(f.seasons, k as string)">{{ v.uz }}</button></div></div>
        <div class="g">
          <label class="f">Vaqt<select v-model="f.time" class="in"><option value="any">Istalgan</option><option value="day">Kunduzi</option><option value="evening">Kechqurun</option></select></label>
          <label class="f">Turg'unlik (1–5)<input v-model.number="f.longevity" type="number" min="1" max="5" class="in"></label>
          <label class="f">Iz qoldirishi (1–5)<input v-model.number="f.sillage" type="number" min="1" max="5" class="in"></label>
        </div>
      </section>

      <section class="card">
        <h3>Rasm va videolar</h3>
        <div class="med">
          <div v-for="(m, i) in f.images" :key="m" class="mi">
            <img :src="`${m}-sm.webp`" alt="" loading="lazy">
            <div class="ma"><button type="button" :disabled="!i" @click="move(f.images, i, -1)">←</button><button type="button" @click="f.images.splice(i, 1)">✕</button></div>
            <small v-if="!i">Asosiy</small>
          </div>
        </div>
        <div class="row"><input v-model="newImg" class="in grow" placeholder="Rasm yo'li: /media/p/nom" @keydown.enter.prevent="addMedia(f.images, newImg, '/media/p/')"><button type="button" class="b" @click="addMedia(f.images, newImg, '/media/p/')">Qo'shish</button></div>
        <div v-for="(m, i) in f.videos" :key="m" class="row vid"><span class="num">{{ m }}</span><button type="button" class="b sm" @click="f.videos.splice(i, 1)">O'chirish</button></div>
        <div class="row"><input v-model="newVid" class="in grow" placeholder="Video yo'li: /media/v/nom" @keydown.enter.prevent="addMedia(f.videos, newVid, '/media/v/')"><button type="button" class="b" @click="addMedia(f.videos, newVid, '/media/v/')">Qo'shish</button></div>
        <p class="muted sm">Fayl yuklash (telefondan rasm/video tashlash) fayl ombori ulanganda qo'shiladi — demo rejimda hozircha mavjud fayllar yo'li bilan ishlaydi.</p>
      </section>

      <div class="sv">
        <button class="b pri lg" :disabled="busy" @click="save">Saqlash</button>
        <span v-if="ok" class="okm">{{ ok }}</span>
        <span v-if="err" class="err">{{ err }}</span>
      </div>
    </template>
    <p v-else-if="err" class="err">{{ err }}</p>
  </div>
</template>

<style scoped>
.pe { display: grid; gap: 14px; max-width: 920px; padding-bottom: 70px; }
.bk { display: inline-flex; align-items: center; gap: 4px; color: var(--a-mute); font-weight: 600; justify-self: start; }
.hd { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.hd h1 { margin: 0; flex: 1; min-width: 180px; }
.sw { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; }
.iss { margin: 0; padding: 10px 14px 10px 30px; background: #FDF0D5; color: #8A5A00; border-radius: 10px; font-size: 13px; }
.card { display: grid; gap: 10px; }
h3 { font-family: var(--f-ui); font-size: 15px; font-weight: 700; margin: 0; }
.g { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; }
.g2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 8px; }
.g3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 8px; }
.ck { display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; }
.sm { font-size: 12.5px; margin: 0; }
.vt { display: grid; gap: 6px; }
.vh, .vr { display: grid; grid-template-columns: 96px repeat(3, minmax(0, 1fr)); gap: 8px; align-items: center; }
.vh { font-size: 12px; color: var(--a-mute); font-weight: 600; }
.vr.off input.in { opacity: .55; }
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chips button { border: 1px solid var(--a-line); background: #fff; border-radius: 999px; padding: 5px 11px; font-size: 13px; color: var(--a-ink); }
.chips button.on { background: var(--a-ink); border-color: var(--a-ink); color: #fff; }
.f > span { font-size: 13px; font-weight: 600; }
.med { display: flex; flex-wrap: wrap; gap: 8px; }
.mi { position: relative; width: 96px; display: grid; gap: 2px; font-size: 11px; color: var(--a-mute); }
.mi img { width: 96px; height: 96px; object-fit: cover; border-radius: 10px; background: #F3F4F7; }
.ma { position: absolute; top: 4px; right: 4px; display: flex; gap: 2px; }
.ma button { width: 24px; height: 24px; border: 0; border-radius: 6px; background: rgba(11,22,49,.75); color: #fff; font-size: 12px; }
.ma button:disabled { opacity: .3; }
.grow { flex: 1; min-width: 0; }
.vid { font-size: 13px; justify-content: space-between; }
.b.sm { min-height: 30px; font-size: 12.5px; }
.sv { position: sticky; bottom: 0; display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 12px 0; background: linear-gradient(transparent, var(--a-bg) 30%); }
.okm { color: #1F5A41; font-weight: 600; font-size: 13px; }
@media (max-width: 860px) { .sv { bottom: 60px; } }
@media (max-width: 520px) {
  .vh, .vr { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .vh span:first-child { display: none; }
  .vr .ck { grid-column: 1 / -1; }
}
</style>
