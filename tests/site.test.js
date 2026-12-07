// Tests du site fabriqué (_site/) : ils vérifient ce que reçoit un visiteur, pas la façon dont le code est écrit.
// Lancer avec : npm test (fabrique le site puis lance les tests).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';

const SITE = '_site';
const lire = (chemin) => parse(readFileSync(join(SITE, chemin), 'utf8'));
const LANGUES = ['fr'];

test('la racine du site mène à la page française', () => {
  const racine = lire('index.html');
  assert.match(racine.querySelector('meta[http-equiv="refresh"]').getAttribute('content'), /url=fr\//);
});

for (const langue of LANGUES) {
  const chemin = `${langue}/index.html`;

  test(`[${langue}] la page existe avec la bonne langue, un titre et une description`, () => {
    assert.ok(existsSync(join(SITE, chemin)), `${chemin} manquant`);
    const page = lire(chemin);
    assert.equal(page.querySelector('html').getAttribute('lang'), langue);
    assert.ok(page.querySelector('title').text.trim().length > 10);
    assert.ok(page.querySelector('meta[name="description"]').getAttribute('content').length > 50);
  });

  test(`[${langue}] un seul titre principal (h1)`, () => {
    assert.equal(lire(chemin).querySelectorAll('h1').length, 1);
  });

  test(`[${langue}] toutes les sections du menu existent`, () => {
    const page = lire(chemin);
    const ancres = page.querySelectorAll('a[href^="#"]').map((a) => a.getAttribute('href')).filter((h) => h.length > 1);
    assert.ok(ancres.length >= 8);
    for (const ancre of new Set(ancres)) {
      assert.ok(page.querySelector(ancre), `la cible ${ancre} n'existe pas`);
    }
  });

  test(`[${langue}] toutes les images existent et ont un texte alternatif`, () => {
    for (const img of lire(chemin).querySelectorAll('img')) {
      const src = img.getAttribute('src');
      assert.ok(img.hasAttribute('alt'), `${src} : attribut alt manquant`);
      assert.ok(existsSync(join(SITE, src)), `${src} introuvable`);
    }
  });

  test(`[${langue}] aucun texte n'est resté vide ou indéfini`, () => {
    const html = readFileSync(join(SITE, chemin), 'utf8');
    assert.doesNotMatch(html, /undefined|\[object Object\]/);
    for (const el of lire(chemin).querySelectorAll('h2, h3, summary, label, .btn')) {
      assert.ok(el.text.trim().length > 0, `élément vide : ${el.outerHTML.slice(0, 80)}`);
    }
  });

  test(`[${langue}] les données partagées apparaissent : lieux, clients, témoignages, équipe, contact`, () => {
    const page = lire(chemin);
    assert.ok(page.querySelectorAll('.lieu-region').length >= 6);
    assert.ok(page.querySelectorAll('.logos .defile > *').length >= 10);
    assert.ok(page.querySelectorAll('.temoin').length >= 6);
    assert.ok(page.querySelector('a[href="mailto:info@team-out.be"]'));
    const lieux = JSON.parse(page.querySelector('#donnees-lieux').text);
    assert.ok(lieux.flatMap((r) => r.sites).length >= 25);
  });
}
