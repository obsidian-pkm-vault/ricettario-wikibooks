// Builds Ricette/ from the Italian Wikibooks cookbook (CC BY-SA 4.0). Needs Node 22+ and pandoc.
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'Ricette')
const PREFIX = 'Libro di cucina/Ricette/'
const API = 'https://it.wikibooks.org/w/api.php'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function api(params) {
  for (let i = 0; ; i += 1) {
    const res = await fetch(`${API}?${new URLSearchParams({ format: 'json', formatversion: '2', action: 'query', maxlag: '5', ...params })}`, { headers: { 'user-agent': 'ricettario-vault/0.1 (personal build script)' } })
    if (res.ok) { const d = await res.json(); if (!d.error) return d }
    if (i === 5) throw new Error(`API ${res.status}`)
    await sleep(3000 * (i + 1))
  }
}

const titles = []
for (let cont = {}; cont; ) {
  const d = await api({ list: 'allpages', apprefix: PREFIX, aplimit: '500', apfilterredir: 'nonredirects', ...cont })
  titles.push(...d.query.allpages.map((p) => p.title))
  cont = d.continue
}
const fileName = (t) => t.slice(PREFIX.length).replace(/\//g, ' - ').replace(/[<>:"\\|?*#^[\]]/g, '').replace(/[. ]+$/, '').trim()
const known = new Map(titles.map((t) => [t.toLowerCase(), fileName(t)]))
const wiki = (host, t) => `https://${host}/wiki/${encodeURIComponent(t.trim().replace(/ /g, '_')).replace(/%2F/g, '/').replace(/\(/g, '%28').replace(/\)/g, '%29')}`

function convert(text) {
  const tags = [], links = []
  let s = text
  s = s.replace(/\[\[\s*(?:Categoria|Category)\s*:\s*([^\]|]+)[^\]]*\]\]/gi, (_, c) => { tags.push(c.trim()); return '' })
  s = s.replace(/\[\[\s*(?:File|Immagine|Image)\s*:(?:[^[\]]|\[\[[^\]]*\]\])*\]\]/gi, '')
  s = s.replace(/<gallery[\s\S]*?<\/gallery>/gi, '')
  s = s.replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, target, label) => {
    const t = target.trim(), shown = (label || t.split('/').pop().replace(/^w:/i, '')).trim()
    const w = t.match(/^:?(?:w|wikipedia):(.*)/i)
    const local = known.get(t.replace(/_/g, ' ').replace(/#.*/, '').toLowerCase())
    links.push(w ? `[${shown}](${wiki('it.wikipedia.org', w[1])})` : local ? `[[${local}|${shown}]]` : shown)
    return `XLINK${links.length - 1}X`
  })
  let md = execFileSync('pandoc', ['-f', 'mediawiki', '-t', 'gfm', '--wrap=none'], { input: s, encoding: 'utf8' })
  md = md.replace(/XLINK(\d+)X/g, (_, i) => links[i]).replace(/<span[^>]*><\/span>\n?/g, '').replace(/\n{3,}/g, '\n\n').trim()
  return { md, tags }
}

fs.rmSync(OUT, { recursive: true, force: true })
fs.mkdirSync(OUT, { recursive: true })
const written = [], skipped = []
for (let i = 0; i < titles.length; i += 50) {
  const d = await api({ prop: 'revisions', rvprop: 'content|ids', rvslots: 'main', titles: titles.slice(i, i + 50).join('|') })
  for (const p of d.query.pages) {
    const rev = p.revisions?.[0]
    const { md, tags } = convert(rev?.slots.main.content ?? '')
    const name = fileName(p.title)
    // Stubs without both ingredients and a method are not usable recipes.
    if (!name || md.length < 200 || !/ingredient/i.test(md)) { skipped.push(p.title); continue }
    const front = ['---', `fonte: "${wiki('it.wikibooks.org', p.title)}"`, `revisione: ${rev.revid}`, 'licenza: CC BY-SA 4.0', ...(tags.length ? ['tags:', ...tags.map((t) => `  - ${JSON.stringify(t.replace(/\s+/g, '-'))}`)] : []), '---']
    fs.writeFileSync(path.join(OUT, `${name}.md`), `${front.join('\n')}\n\n# ${p.title.slice(PREFIX.length)}\n\n${md}\n`)
    written.push(name)
  }
  await sleep(500)
}
written.sort((a, b) => a.localeCompare(b, 'it'))
fs.writeFileSync(path.join(ROOT, 'Indice.md'), `# Indice (${written.length} ricette)\n\n${written.map((n) => `- [[${n}]]`).join('\n')}\n`)
console.log({ pages: titles.length, written: written.length, skipped: skipped.length })
