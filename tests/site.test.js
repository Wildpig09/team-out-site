// Tests du site fabriqué (_site/) : ils vérifient ce que reçoit un visiteur, pas la façon dont le code est écrit.
// Lancer avec : npm test (fabrique le site puis lance les tests).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';
import { load as lireYaml } from 'js-yaml';
import sharp from 'sharp';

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

test('robots.txt autorise tout le monde et indique le plan du site', () => {
  const robots = readFileSync(join(SITE, 'robots.txt'), 'utf8');
  assert.ok(robots.includes('Allow: /'));
  assert.doesNotMatch(robots, /Disallow/);
  assert.ok(robots.includes('Sitemap: https://team-out.be/sitemap.xml'));
});

test("sitemap.xml liste l'accueil et la page légale des trois langues", () => {
  const plan = readFileSync(join(SITE, 'sitemap.xml'), 'utf8');
  const adresses = [...plan.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  const legales = LANGUES.map((l) => `https://team-out.be/${l}/${donnees(`textes/${l}.yaml`).legal.adresse}/`);
  assert.deepEqual(adresses, [...LANGUES.map((l) => `https://team-out.be/${l}/`), ...legales]);
  for (const a of adresses) assert.ok(existsSync(join(SITE, a.replace('https://team-out.be/', ''), 'index.html')), `${a} n'existe pas`);
});

test('llms.txt présente Team Out aux assistants IA, en texte propre', () => {
  const texte = readFileSync(join(SITE, 'llms.txt'), 'utf8');
  assert.match(texte, /^# Team Out/);
  assert.match(texte, /Challenge d'orientation/);
  assert.ok(texte.includes('info@team-out.be'));
  for (const l of LANGUES) assert.ok(texte.includes(`https://team-out.be/${l}/`));
  assert.doesNotMatch(texte, /&#|&amp;|&quot;|undefined/);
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

  test(`[${langue}] indexable, avec adresse canonique et aperçu de partage propres à la langue`, async () => {
    const page = lire(chemin);
    const meta = (p) => page.querySelector(`meta[property="${p}"]`)?.getAttribute('content');
    assert.equal(page.querySelector('meta[name="robots"]'), null, "la page ne doit plus interdire l'indexation");
    assert.equal(page.querySelector('link[rel="canonical"]').getAttribute('href'), `https://team-out.be/${langue}/`);
    assert.equal(meta('og:title'), page.querySelector('title').text);
    assert.equal(meta('og:description'), page.querySelector('meta[name="description"]').getAttribute('content'));
    assert.equal(meta('og:url'), `https://team-out.be/${langue}/`);
    assert.equal(meta('og:image'), `https://team-out.be/images/partage-${langue}.jpg`);
    assert.match(meta('og:locale'), new RegExp(`^${langue}_`));
    const image = await sharp(join(SITE, `images/partage-${langue}.jpg`)).metadata();
    assert.deepEqual([image.width, image.height], [1200, 630]);
  });

  test(`[${langue}] données structurées valides ; la FAQ structurée est exactement la FAQ visible`, () => {
    const page = lire(chemin);
    const scripts = page.querySelectorAll('script[type="application/ld+json"]');
    assert.equal(scripts.length, 1);
    const graphe = JSON.parse(scripts[0].text)['@graph'];
    const parType = Object.fromEntries(graphe.map((x) => [x['@type'], x]));
    assert.equal(parType.Organization.name, 'Team Out');
    assert.equal(parType.Organization.email, 'info@team-out.be');
    assert.ok(parType.Service.name && parType.Service.provider['@id'] === parType.Organization['@id']);
    const visible = page.querySelectorAll('#faq details').map((d) => [d.querySelector('summary').text, d.querySelector('p').text]);
    const structuree = parType.FAQPage.mainEntity.map((q) => [q.name, q.acceptedAnswer.text]);
    assert.deepEqual(structuree, visible);
  });

  test(`[${langue}] page Mentions légales et vie privée complète et reliée au reste du site`, () => {
    const legal = donnees(`textes/${langue}.yaml`).legal.adresse;
    const cheminLegal = `${langue}/${legal}/index.html`;
    assert.ok(existsSync(join(SITE, cheminLegal)), `${cheminLegal} manquant`);
    const page = lire(cheminLegal);
    const html = readFileSync(join(SITE, cheminLegal), 'utf8');
    assert.equal(page.querySelector('html').getAttribute('lang'), langue);
    assert.equal(page.querySelectorAll('h1').length, 1);
    assert.ok(page.querySelector('#mentions') && page.querySelector('#vie-privee'));
    for (const attendu of ['Vertical SRL', 'BE 0837.976.565', '4141 Louveigné', 'OVH', 'info@team-out.be']) assert.ok(html.includes(attendu), `${attendu} absent`);
    assert.doesNotMatch(html, /\{\w+\}|undefined/, "un champ {…} n'a pas été remplacé");
    assert.equal(page.querySelector('link[rel="canonical"]').getAttribute('href'), `https://team-out.be/${langue}/${legal}/`);
    // Depuis la page légale : le menu ramène aux sections de l'accueil, le sélecteur mène aux pages légales des autres langues.
    const accueil = lire(chemin);
    for (const a of page.querySelectorAll('nav.menu > a')) {
      const [adresse, ancre] = a.getAttribute('href').split('#');
      assert.equal(adresse, `/${langue}/`);
      assert.ok(accueil.querySelector('#' + ancre), `#${ancre} absent de l'accueil`);
    }
    for (const a of page.querySelectorAll('.langues a')) assert.ok(existsSync(join(SITE, a.getAttribute('href'), 'index.html')), a.getAttribute('href'));
    // Depuis l'accueil : le pied de page et la case du formulaire mènent à cette page.
    assert.equal(accueil.querySelector('footer.pied a[href$="/"]').getAttribute('href'), `/${langue}/${legal}/`);
    assert.equal(accueil.querySelector('label.case a').getAttribute('href'), `/${langue}/${legal}/#vie-privee`);
  });

  test(`[${langue}] le formulaire de devis est relié au script d'envoi`, () => {
    const form = lire(chemin).querySelector('form[data-devis]');
    assert.equal(form.getAttribute('action'), '/devis.php');
    assert.equal(form.getAttribute('method'), 'post');
    assert.equal(form.querySelector('input[name="langue"]').getAttribute('value'), langue);
    assert.ok(form.querySelector('[data-statut][aria-live]'), "zone de message pour lecteurs d'écran");
    for (const nom of ['contact', 'organisation', 'email', 'participants', 'accord']) assert.ok(form.querySelector(`[name="${nom}"][required]`), `${nom} obligatoire`);
    assert.ok(existsSync(join(SITE, 'devis.php')));
    assert.ok(!readFileSync(join(SITE, 'devis.php'), 'utf8').includes('{{'), 'textes du script non remplis');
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
