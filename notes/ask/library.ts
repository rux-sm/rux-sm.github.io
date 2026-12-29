// What Ask reads: the guides Notes publishes and the private shelf, as pages
// Claude can cite. It imports nothing, so it runs the same in the Edge runtime
// and under Node, where tools/check-ask.mjs tries it; the ranking is
// `../rank.js`, handed in, so Ask finds what the Search page finds.
//
// A PAGE is a guide's task or process, or one section of a shelf document,
// because the shelf's longest document is far more than a question needs. Its
// text is a list of blocks, a step or a row each, since Claude cites a block
// whole. A long page is cut, and Claude can ask for the rest.

export type SearchRow = { k: string; n: string; x: string; h: string; t: string }
export type ShelfRow = { id: string; kind: string; body: Doc }
export type Page = {
  source: string            // what Claude cites it by
  title: string
  href: string | null       // its page in Notes, or null where it has none
  walked: boolean | null    // whether someone has done it in LN; null where that is not asked
  blocks: string[]
}
type Rank = {
  ready(rows: { n: string; x: string }[]): unknown
  rank(index: unknown, typed: string): { h: string }[]
}
// Atlas's documents, by the parts read here; `standards/export-json.md` in atlas is the whole shape.
type Said = { text?: string; tokens?: { v?: string; label?: string }[] } | null | undefined
type Row = { cells?: Said[] }
type Block = Said & { kind: string; title?: string; columns?: string[]; rows?: Row[]; items?: Said[] }
type Doc = {
  id: string; kind: string; title: string; summary?: string; session?: string; sessionCode?: string; route?: string
  walked?: string | null; achieves?: Said; why?: Said; before?: Said[]; blocks?: Block[]; problems?: Block; variants?: Block
  tasks?: { title: string; id: string; achieves?: Said }[]
  intro?: Block[]; topics?: { n?: number; title: string; blocks?: Block[] }[]
}

// How many pages one search answers, and how much of each.
const GUIDES = 6, SECTIONS = 3
const CUT = 6000, WHOLE = 24000

const said = (part: Said): string =>
  (part?.text ?? part?.tokens?.map(t => t.v ?? t.label ?? '').join('') ?? '').replace(/\s+/g, ' ').trim()

// A table's rows as sentences, each cell after its column's name but the first.
const rows = (block: Block | undefined, lead: (cells: string[], columns: string[]) => string): string[] =>
  (block?.rows ?? []).map(r => lead((r.cells ?? []).map(said), block?.columns ?? [])).filter(Boolean)
const named = (cells: string[], columns: string[]) =>
  cells.map((c, i) => (c && c !== '—' ? (i && columns[i] ? `${columns[i]}: ${c}` : c) : '')).filter(Boolean).join('. ')

const flat = (blocks: Block[] | undefined): string[] => (blocks ?? []).flatMap(b => {
  if (b.kind === 'heading') return [b.title ?? '']
  if (b.rows) return rows(b, named)
  if (b.items) return b.items.map(said)
  return [said(b)]
}).filter(Boolean)

export function taskPage(doc: Doc): Page {
  const steps = (doc.blocks ?? []).flatMap(b => b.kind === 'steps'
    ? rows(b, ([n, act, see]) => `Step ${n}: ${act}${see && see !== '—' ? ` You should see: ${see}` : ''}`)
    : flat([b]))
  return {
    source: `do/${doc.id}`, title: doc.title, href: `do/${doc.id}.html`, walked: Boolean(doc.walked),
    blocks: [
      [said(doc.achieves), doc.session && `Session: ${doc.session}${doc.sessionCode ? ` (${doc.sessionCode})` : ''}.`,
        doc.route && `Menu: ${doc.route}.`].filter(Boolean).join(' '),
      ...(doc.before ?? []).map(b => `Before you start: ${said(b)}`),
      doc.why ? `Why LN works this way: ${said(doc.why)}` : '',
      ...steps,
      ...rows(doc.problems, ([symptom, fix]) => `Problem: ${symptom}. What to do: ${fix}`),
      ...rows(doc.variants, ([what, change]) => `Variant: ${what}. What changes: ${change}`),
    ].filter(Boolean),
  }
}

export function processPage(doc: Doc): Page {
  return {
    source: `follow/${doc.id}`, title: doc.title, href: `follow/${doc.id}.html`, walked: null,
    blocks: [`This guide's purpose: ${doc.summary ?? doc.title}`,
      ...(doc.before ?? []).map(b => `Before you start: ${said(b)}`),
      ...(doc.tasks ?? []).map((t, i) => `Task ${i + 1}: ${t.title} (do/${t.id}). ${said(t.achieves)}`)],
  }
}

// A shelf document as one page a section. `published` holds the pages Notes
// has, because a session with nothing to say yet has none to link.
export function shelfPages(shelf: ShelfRow[], published: Set<string>): Page[] {
  return shelf.flatMap(({ id, kind, body }) => {
    const path = `${kind === 'idea' ? 'ideas' : 'screens'}/${id}`
    const href = published.has(`${path}.html`) ? `${path}.html` : null
    return [{ title: '', blocks: body.intro }, ...(body.topics ?? [])]
      .map((t, i) => ({ source: `${path}#${i}`, title: t.title ? `${body.title}: ${t.title}` : body.title, href, walked: null, blocks: flat(t.blocks) }))
      .filter(p => p.blocks.length && !/: Sources?$/.test(p.title))
  })
}

// The page cut to `most` characters at a block, saying so where it was.
export function cut(page: Page, most: number): Page {
  let used = 0, n = 0
  while (n < page.blocks.length && (used += page.blocks[n].length) <= most) n++
  if (n === page.blocks.length) return page
  const blocks = n ? page.blocks.slice(0, n) : [page.blocks[0].slice(0, most)]
  return { ...page, blocks: [...blocks, `(This page goes on. read_page ${page.source.split('#')[0]} gives the rest.)`] }
}

export type Library = {
  search(typed: string): Promise<Page[]>
  read(source: string): Promise<Page | null>
}

// The library over what the function fetched: search.json's rows, the shelf,
// and a way to fetch one guide's document.
export function library({ search, index, shelf, guide }: {
  search: Rank; index: SearchRow[]; shelf: ShelfRow[]; guide(id: string): Promise<Doc | null>
}): Library {
  const published = new Set(index.map(r => r.h))
  const guides = index.filter(r => !/^(screens|ideas)\//.test(r.h))
  const sections = shelfPages(shelf, published)
  const guideIndex = search.ready(guides)
  const sectionIndex = search.ready(sections.map(p => ({ n: p.title, x: p.blocks.join(' '), h: p.source })))
  const bySource = new Map(sections.map(p => [p.source, p]))

  // A guide by its address in Notes. A row that has no page of its own is its own text.
  const open = async (href: string): Promise<Page | null> => {
    const [, folder, id, part] = href.match(/^(do|follow)\/([\w-]+)\.html(?:#(.+))?$/) ?? []
    if (!folder) return null
    if (id === 'index') {
      const row = guides.find(r => r.h === href)
      return row ? { source: `do/index#${part}`, title: row.n, href, walked: null, blocks: [row.x] } : null
    }
    const doc = await guide(id)
    return doc && (folder === 'do' ? taskPage(doc) : processPage(doc))
  }

  return {
    async search(typed) {
      const wanted = [...new Set(search.rank(guideIndex, typed).map(r => r.h))].slice(0, GUIDES)
      const found = (await Promise.all(wanted.map(open))).filter((p): p is Page => Boolean(p))
      const near = search.rank(sectionIndex, typed).slice(0, SECTIONS).map(r => bySource.get(r.h)!)
      return [...found, ...near].map(p => cut(p, CUT))
    },
    async read(source) {
      const path = source.trim().replace(/\.html$/, '').replace(/#.*$/, '')
      if (/^(screens|ideas)\//.test(path)) {
        const parts = sections.filter(p => p.source.startsWith(`${path}#`))
        if (!parts.length) return null
        const [first] = parts
        return cut({ ...first, source: path, title: first.title.split(': ')[0], blocks: parts.flatMap(p => [p.title, ...p.blocks]) }, WHOLE)
      }
      const page = await open(`${path}.html`)
      return page && cut(page, WHOLE)
    },
  }
}
