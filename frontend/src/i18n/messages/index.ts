// Each file holds one area of the site, with French and English side by side,
// so a translation is reviewed next to its source.
type Tree = { [key: string]: string | string[] | Tree }
type Section = { fr: Tree; en: Tree }

const modules = import.meta.glob<{ default: Section }>('./*.ts', { eager: true })

export function pick(lang: 'fr' | 'en'): Tree {
  const out: Tree = {}
  for (const [path, mod] of Object.entries(modules)) {
    if (path === './index.ts') continue
    const name = path.slice(2, -3)
    out[name] = mod.default[lang]
  }
  return out
}
