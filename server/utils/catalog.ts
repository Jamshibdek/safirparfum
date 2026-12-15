// Katalog hozircha data/*.json da (2-bosqichda bazaga ko'chadi). Server narxni mijozdan emas, shu yerdan oladi.
import productsJson from '../../data/products.json'
import settingsJson from '../../data/settings.json'

type P = { slug: string; name: string; brand: string; sizes: { ml: number; price: number; stock: number }[] }
const bySlug = new Map((productsJson as P[]).map(p => [p.slug, p]))

export function catalogVariant(slug: string, ml: number) {
  const p = bySlug.get(slug)
  const s = p?.sizes.find(x => x.ml === ml)
  return p && s ? { product: p, size: s } : null
}

export const shopSettings = settingsJson as { delivery: { tashkent: number; regions: number; freeFrom: number }; promo: { code: string; type: string; value: number; min: number }[] }
