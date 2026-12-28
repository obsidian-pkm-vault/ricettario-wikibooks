# Ricettario Wikibooks (vault di Obsidian)

Le ricette del [Libro di cucina](https://it.wikibooks.org/wiki/Libro_di_cucina) di Wikibooks in
italiano, convertite in Markdown. Aprire la cartella come vault e partire da [[Indice]].

## Licenza e attribuzione

I testi sono degli autori di Wikibooks, distribuiti con licenza
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.it). Ogni nota indica nel campo
`fonte` la pagina originale, la cui cronologia elenca gli autori. Modifiche: conversione in Markdown,
immagini rimosse, pagine senza ingredienti escluse. Le opere derivate mantengono la stessa licenza.

## Rigenerare

`node scripts/build.mjs` (Node 22+ e pandoc). Sovrascrive `Ricette/` e `Indice.md`.
