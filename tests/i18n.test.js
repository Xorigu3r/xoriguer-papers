// Comprova que tots els textos de l'app tenen traducció al castellà, al francès i a l'anglès i que les {variables} coincideixen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ES } from '../js/i18n-es.js';
import { FR } from '../js/i18n-fr.js';
import { EN } from '../js/i18n-en.js';
import { TEXTOS as nomina } from '../js/nomina/textos.js';
import { TEXTOS as llum } from '../js/llum/textos.js';

const arrel = new URL('../', import.meta.url);
const llegeix = (r) => readFileSync(new URL(r, arrel), 'utf8');

export function clausDelCodi() {
  const claus = new Set();
  // Tots els .js de js/ i les seves carpetes (menys els diccionaris d'idioma)
  const arrels = readdirSync(new URL('js/', arrel)).filter((f) => f.endsWith('.js') && !f.startsWith('i18n')).map((f) => `js/${f}`);
  const fitxers = [...arrels, ...['nomina', 'llum'].flatMap((d) => readdirSync(new URL(`js/${d}/`, arrel)).map((f) => `js/${d}/${f}`))];
  const re = /\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g;
  for (const f of fitxers) {
    for (const m of llegeix(f).matchAll(re)) claus.add((m[1] ?? m[2]).replace(/\\(.)/g, '$1'));
  }
  const html = llegeix('index.html');
  for (const m of html.matchAll(/data-t(?:-title|-aria)?="([^"]*)"/g)) claus.add(m[1]);
  // Textos visibles de les dades de cada any: grups de cotització i noms de les fonts oficials
  for (const f of readdirSync(new URL('data/', arrel)).filter((n) => /^(nomina|llum)-\d{4}\.json$/.test(n))) {
    const d = JSON.parse(llegeix(`data/${f}`));
    for (const v of Object.values(d.grupsCotitzacio ?? {})) claus.add(v);
    for (const font of [...(d.fonts ?? []), ...(d.boSocial?.fonts ?? [])]) claus.add(font.nom);
  }
  return claus;
}

const IDIOMES = { es: ES, fr: FR, en: EN };
const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const etiquetes = (s) => [...s.matchAll(/<\/?(\w+)/g)].map((m) => m[0]).join('');

for (const [codi, DIC] of Object.entries(IDIOMES)) {
  test(`[${codi}] tots els textos tenen traducció`, () => {
    const falten = [...clausDelCodi()].filter((k) => !(k in DIC));
    assert.deepEqual(falten, [], `Falten traduccions:\n${falten.join('\n')}`);
  });
  test(`[${codi}] les variables {x} i les etiquetes HTML coincideixen`, () => {
    for (const [ca, tr] of Object.entries(DIC)) {
      assert.equal(vars(tr), vars(ca), ca);
      assert.equal(etiquetes(tr), etiquetes(ca), ca);
    }
  });
  test(`[${codi}] no hi ha traduccions sobrants`, () => {
    const claus = clausDelCodi();
    assert.deepEqual(Object.keys(DIC).filter((k) => !claus.has(k)), []);
  });
}

// Explicacions i glossaris (js/nomina/textos.js i js/llum/textos.js): mateixes claus i mateix nombre de termes a tots els idiomes
test('explicacions i glossaris en els 4 idiomes', () => {
  for (const { EXPLICACIONS, GLOSSARI } of [nomina, llum]) {
    for (const codi of ['es', 'fr', 'en']) {
      assert.deepEqual(Object.keys(EXPLICACIONS[codi]).sort(), Object.keys(EXPLICACIONS.ca).sort(), codi);
      assert.equal(GLOSSARI[codi].length, GLOSSARI.ca.length, codi);
    }
  }
});
