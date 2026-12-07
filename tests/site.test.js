// Tests du site fabriqué (_site/) : ils vérifient ce que reçoit un visiteur, pas la façon dont le code est écrit.
// Lancer avec : npm test (fabrique le site puis lance les tests).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';
import { load as lireYaml } from 'js-yaml';

const SITE = '_site';
const lire = (chemin) => parse(readFileSync(join(SITE, chemin), 'utf8'));
const LANGUES = ['fr', 'nl', 'en'];
const donnees = (fichier) => lireYaml(readFileSync(join('src/_data', fichier), 'utf8'));

// Liste tous les textes d'un fichier de langue sous la forme « chemin -> valeur » (ex. faq.questions.0.q).
function aplatir(objet, prefixe = '', resultat = {}) {
  for (const [cle, valeur] of Object.entries(objet)) {
    const chemin = prefixe ? `${prefixe}.${cle}` : cle;
    if (valeur && typeof valeur === 'object') aplatir(valeur, chemin, resultat);
    else resultat[chemin] = valeur;
  }
  return resultat;
}

test('les trois langues ont exactement les mêmes textes, aucun vide', () => {
  const fr = aplatir(donnees('textes/fr.yaml'));
  for (const langue of ['nl', 'en']) {
    const autre = aplatir(donnees(`textes/${langue}.yaml`));
    assert.deepEqual(Object.keys(autre).sort(), Object.keys(fr).sort(), `${langue}.yaml n'a pas les mêmes textes que fr.yaml`);
    for (const [cle, valeur] of Object.entries(autre)) {
      assert.ok(String(valeur).trim().length > 0, `${langue} : texte vide pour ${cle}`);
    }
    // Un long texte identique au français est probablement resté non traduit.
    const memesVolontairement = ['menu.logo_alt']; // identique dans toutes les langues (slogan du logo)
    const identiques = Object.keys(fr).filter((k) => typeof fr[k] === 'string' && fr[k].length > 25 && fr[k] === autre[k] && !memesVolontairement.includes(k));
    assert.deepEqual(identiques, [], `${langue} : textes restés en français`);
  }
});

test('témoignages et équipe sont traduits dans les trois langues', () => {
  for (const t of donnees('temoignages.yaml')) {
    for (const l of LANGUES) assert.ok(t.texte[l], `témoignage de ${t.auteur} sans version ${l}`);
  }
  for (const p of donnees('equipe.yaml')) {
    for (const l of LANGUES) assert.ok(p.description[l], `${p.prenom} sans description ${l}`);
  }
});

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

  test(`[${langue}] liens vers les autres langues (Google et sélecteur)`, () => {
    const page = lire(chemin);
    const alternatives = Object.fromEntries(page.querySelectorAll('link[rel="alternate"]').map((l) => [l.getAttribute('hreflang'), l.getAttribute('href')]));
    for (const l of LANGUES) assert.equal(alternatives[l], `https://team-out.be/${l}/`);
    assert.equal(alternatives['x-default'], 'https://team-out.be/fr/');
    const selecteur = page.querySelectorAll('.langues a');
    assert.deepEqual(selecteur.map((a) => a.getAttribute('href')), LANGUES.map((l) => `/${l}/`));
    assert.equal(page.querySelector('.langues a[aria-current="page"]').getAttribute('href'), `/${langue}/`);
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
    const page = lire(chemin);
    for (const img of page.querySelectorAll('img')) {
      const src = img.getAttribute('src');
      assert.ok(img.hasAttribute('alt'), `${src} : attribut alt manquant`);
      assert.ok(existsSync(join(SITE, src)), `${src} introuvable`);
    }
    for (const source of page.querySelectorAll('source')) {
      for (const fichier of source.getAttribute('srcset').split(',').map((x) => x.trim().split(' ')[0])) {
        assert.ok(existsSync(join(SITE, fichier)), `${fichier} introuvable`);
      }
    }
  });

  test(`[${langue}] les photos sont proposées en formats légers (AVIF et WebP)`, () => {
    const page = lire(chemin);
    const photos = page.querySelectorAll('picture');
    assert.ok(photos.length >= 8, 'les photos devraient être optimisées');
    for (const p of photos) {
      const types = p.querySelectorAll('source').map((x) => x.getAttribute('type'));
      assert.ok(types.includes('image/avif') && types.includes('image/webp'), p.outerHTML.slice(0, 120));
    }
    const hero = page.querySelector('.hero-photo .principale');
    assert.equal(hero.getAttribute('loading'), 'eager', "l'image d'accroche doit s'afficher tout de suite");
    assert.equal(page.querySelector('.equipe img').getAttribute('loading'), 'lazy');
  });

  test(`[${langue}] rien n'est chargé depuis un autre site (polices, scripts, styles, images)`, () => {
    const page = lire(chemin);
    const adresses = [
      // Les liens « alternate » et « canonical » désignent des pages, pas des fichiers chargés.
      ...page.querySelectorAll('link[href]').filter((x) => !['alternate', 'canonical'].includes(x.getAttribute('rel'))).map((x) => x.getAttribute('href')),
      ...page.querySelectorAll('script[src], img[src], iframe[src]').map((x) => x.getAttribute('src'))
    ];
    for (const a of adresses) assert.doesNotMatch(a, /^(https?:)?\/\//, `ressource extérieure : ${a}`);
    const css = readFileSync(join(SITE, 'assets/css/site.css'), 'utf8');
    assert.doesNotMatch(css, /url\(["']?(https?:)?\/\//, 'la feuille de style charge une ressource extérieure');
    assert.ok(existsSync(join(SITE, 'assets/polices/inter.woff2')) && existsSync(join(SITE, 'assets/polices/space-grotesk.woff2')));
    assert.ok(existsSync(join(SITE, 'assets/carte/leaflet.js')));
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
