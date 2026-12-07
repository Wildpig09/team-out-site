// Accessibilité : ce qu'il faut pour naviguer au clavier ou avec un lecteur d'écran (personnes malvoyantes).
// Vérifié sur chaque page fabriquée. Les contrastes de couleurs sont vérifiés sur les couleurs de la feuille de style.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';

const SITE = '_site';
const PAGES = ['fr/index.html', 'nl/index.html', 'en/index.html', 'fr/mentions-legales/index.html', 'nl/wettelijke-vermeldingen/index.html', 'en/legal-notice/index.html'];
const texte = (el) => el.text.replace(/\s+/g, ' ').trim();

for (const chemin of PAGES) {
  const page = parse(readFileSync(join(SITE, chemin), 'utf8'));

  test(`[${chemin}] un lien « Aller au contenu » en tout premier, vers le contenu principal`, () => {
    const premier = page.querySelector('body a');
    assert.equal(premier.getAttribute('href'), '#contenu');
    assert.ok(texte(premier).length > 5);
    assert.equal(page.querySelector('#contenu').tagName, 'MAIN');
  });

  test(`[${chemin}] les titres se suivent sans sauter de niveau`, () => {
    const niveaux = page.querySelectorAll('h1, h2, h3, h4').map((h) => Number(h.tagName[1]));
    assert.equal(niveaux[0], 1, 'la page commence par le titre principal');
    niveaux.forEach((n, i) => {
      if (i > 0) assert.ok(n <= niveaux[i - 1] + 1, `saut de h${niveaux[i - 1]} à h${n}`);
    });
  });

  test(`[${chemin}] chaque lien, bouton et champ a un nom compréhensible`, () => {
    for (const a of page.querySelectorAll('a')) {
      const nom = texte(a) || a.getAttribute('aria-label') || a.querySelector('img')?.getAttribute('alt');
      assert.ok(nom, `lien sans nom : ${a.outerHTML.slice(0, 100)}`);
    }
    for (const b of page.querySelectorAll('button')) {
      assert.ok(texte(b) || b.getAttribute('aria-label'), `bouton sans nom : ${b.outerHTML.slice(0, 100)}`);
    }
    for (const champ of page.querySelectorAll('input:not([type="hidden"]), select, textarea')) {
      let parent = champ.parentNode;
      while (parent && parent.tagName !== 'LABEL') parent = parent.parentNode;
      assert.ok(parent || champ.getAttribute('aria-label'), `champ sans libellé : ${champ.outerHTML.slice(0, 100)}`);
    }
  });
}

// Contraste entre texte et fond (norme WCAG AA) : 4,5 pour le texte courant, 3 pour les grands titres.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contraste = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

test('les couleurs de texte sont assez contrastées sur leur fond', () => {
  const css = readFileSync(join(SITE, 'assets/css/site.css'), 'utf8');
  const v = Object.fromEntries([...css.matchAll(/--([\w-]+):(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
  const couleur = (regle, prop = 'color') => {
    // Cherche « regle{…color:#xxxxxx » (ou une variable --nom) au début d'une ligne de la feuille de style.
    const debut = css.split('\n').find((ligne) => ligne.startsWith(regle + '{'));
    const m = debut && debut.match(new RegExp('[{;]' + prop + ':(#[0-9A-Fa-f]{6}|var\\(--[\\w-]+\\))'));
    assert.ok(m, `règle introuvable : ${regle}`);
    return m[1].startsWith('var') ? v[m[1].slice(6, -1)] : m[1];
  };
  const paires = [
    ['texte courant', v.texte, v.creme, 4.5],
    ['accroche', couleur('.hero', 'color'), v.anthracite, 4.5],
    ['petit titre de l\'accroche', couleur('.hero .surtitre'), v.anthracite, 4.5],
    ['nom de client sans logo', couleur('.logos .nom'), '#FFFFFF', 4.5],
    ['petites mentions des fiches', couleur('.fiche small'), '#FFFFFF', 4.5],
    ['précisions des champs', couleur('label small'), v.creme, 4.5],
    ['date de mise à jour', couleur('.legal .maj'), v.creme, 4.5],
    ['pied de page', couleur('footer.pied'), v.anthracite, 4.5],
    ['bouton vert', v.encre, v.vert, 4.5],
    ['grands titres verts sur gris (19 px gras et plus)', v.vert, v.anthracite, 3]
  ];
  for (const [nom, texteCouleur, fond, minimum] of paires) {
    const c = contraste(texteCouleur, fond);
    assert.ok(c >= minimum, `${nom} : contraste ${c.toFixed(2)} (minimum ${minimum})`);
  }
});
