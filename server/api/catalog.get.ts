// Sayt katalogi bazadan [2-bosqich]. Hajmni kichik tutish uchun: bundle'dagi JSON bilan bir xil atirlar faqat slug bilan yuboriladi.
const stable = (v: unknown): string => Array.isArray(v) ? `[${v.map(stable).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().filter(k => (v as any)[k] !== undefined).map(k => `${JSON.stringify(k)}:${stable((v as any)[k])}`).join(',')}}`
    : JSON.stringify(v ?? null)
let baseStr: Map<string, string> | null = null

export default defineEventHandler(async event => {
  setHeader(event, 'cache-control', 'no-store')
  const { products, hidden, bundles } = await loadCatalog()
  baseStr ??= new Map(baseProducts.map(p => [p.slug, stable(p)]))
  const pack = (list: typeof products) => list.map(p => baseStr!.get(p.slug) === stable(p) ? p.slug : p)
  return { v: 1, products: pack(products), hidden: pack(hidden), bundles }
})
