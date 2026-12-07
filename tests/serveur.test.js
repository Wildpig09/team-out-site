// Tests des réglages du serveur OVH (_site/.htaccess). Apache n'est pas disponible ici : on rejoue en JavaScript
// les règles de redirection sur de vraies adresses de l'ancien site, et on vérifie les protections annoncées.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';

const SITE = '_site';
const htaccess = readFileSync(join(SITE, '.htaccess'), 'utf8');

// Adresses relevées dans le plan du site WordPress (team-out.be/fr/sitemap.xml) le 7 décembre 2026.
const ANCIENNES = {
  'fr/formules/la-course-dorientation/': '#principe',
  'fr/formules/les-epreuves/': '#epreuves',
  'fr/formules/': '#principe',
  'fr/feature/challenge_d_orientation/': '#principe',
  'fr/feature/challenge_outdoor/': '#sur-mesure',
  'fr/feature/offre_sur_mesure/': '#sur-mesure',
  'fr/faq/journee-type/': '#deroulement',
  'fr/faq/equipement/': '#faq',
  'fr/faq/equipement/teamout_materiel/': '#faq',
  'fr/faq/': '#faq',
  'fr/localisations/': '#lieux',
  'fr/demande_de_devis/': '#devis',
  'fr/presentation/': '#equipe',
  'fr/presentation/xtof_mini/': '#equipe',
  'fr/pourquoi-choisir/': '#principe',
  'fr/pourquoi-choisir-team-out-2/': '#principe',
  'fr/un-accord-tout-terrain/': '#principe',
  'fr/testimonial/tractebel/': '#references',
  'fr/testimonial/voo-simon/img_2690/': '#references',
  'fr/client/axa/': '#references',
  'fr/client/mutualite-chretienne/logo_mc_button/': '#references',
  'fr/slideshow/offre-multisport/': '',
  'fr/hello-world/': ''
};

// Règles « ancienne adresse -> nouvelle » de la section 3 du fichier.
const regles = [...htaccess.matchAll(/^RewriteRule \^(fr\/[^ ]+) (\/fr\/[^ ]*) \[R=301,L,NE,QSD\]$/gm)]
  .map(([, motif, cible]) => ({ motif: new RegExp('^' + motif), cible }));

function rediriger(chemin) {
  const regle = regles.find((r) => r.motif.test(chemin));
  return regle ? regle.cible : null;
}

test('les réglages du serveur, la page 404 et la version de PHP sont publiés avec le site', () => {
  for (const f of ['.htaccess', '.ovhconfig', '404.html']) assert.ok(existsSync(join(SITE, f)), `${f} manquant`);
  assert.match(readFileSync(join(SITE, '.ovhconfig'), 'utf8'), /app\.engine\.version=8\.[1-9]/);
  assert.match(htaccess, /^ErrorDocument 404 \/404\.html$/m);
});

test('chaque ancienne adresse du site WordPress mène à la bonne section, qui existe', () => {
  const accueil = parse(readFileSync(join(SITE, 'fr/index.html'), 'utf8'));
  assert.ok(regles.length >= 15, 'règles de redirection introuvables');
  for (const [ancienne, ancre] of Object.entries(ANCIENNES)) {
    assert.equal(rediriger(ancienne), `/fr/${ancre}`, ancienne);
    if (ancre) assert.ok(accueil.querySelector(ancre), `${ancre} absent de la page d'accueil`);
  }
  // Les nouvelles pages ne sont jamais prises pour d'anciennes adresses.
  for (const page of ['fr/', 'fr/mentions-legales/', 'nl/', 'en/', 'fr/index.html']) assert.equal(rediriger(page), null, page);
});

test('https://team-out.be sans www est l\'adresse officielle ; la racine mène au français', () => {
  assert.match(htaccess, /RewriteCond %\{HTTP_HOST\} \^www\\.team-out\\.be\$ \[NC\]\nRewriteRule \^ https:\/\/team-out\.be%\{REQUEST_URI\} \[R=301,L,NE\]/);
  assert.match(htaccess, /RewriteCond %\{SERVER_PORT\} \^80\$\nRewriteRule \^ https:\/\/team-out\.be/);
  assert.match(htaccess, /^RewriteRule \^\$ \/fr\/ \[R=301,L\]$/m);
});

test('protections : seuls le site et les fonds de carte IGN peuvent être chargés', () => {
  const csp = htaccess.match(/Content-Security-Policy "([^"]+)"/)[1];
  for (const regle of ["default-src 'self'", "script-src 'self'", "frame-ancestors 'none'", "form-action 'self'", "object-src 'none'"]) {
    assert.ok(csp.includes(regle), regle);
  }
  // Toute adresse extérieure utilisée par le JavaScript du site doit être autorisée, et rien d'autre.
  const js = readFileSync(join(SITE, 'assets/js/site.js'), 'utf8');
  const exterieurs = [...new Set([...js.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1]))];
  assert.deepEqual(exterieurs, ['cartoweb.wmts.ngi.be']);
  assert.deepEqual([...csp.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1]), exterieurs);
  for (const entete of ['Strict-Transport-Security', 'X-Frame-Options', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy']) {
    assert.match(htaccess, new RegExp(`^Header always set ${entete} `, 'm'), entete);
  }
});

test('aucune page n\'a besoin de styles ou de scripts écrits dans le HTML (interdits par les protections)', () => {
  for (const page of ['fr/index.html', 'nl/index.html', 'en/index.html', 'fr/mentions-legales/index.html', '404.html']) {
    const html = parse(readFileSync(join(SITE, page), 'utf8'));
    assert.equal(html.querySelectorAll('[style]').length, 0, `${page} : attribut style`);
    assert.equal(html.querySelectorAll('style').length, 0, `${page} : balise <style>`);
    for (const s of html.querySelectorAll('script:not([src])')) {
      assert.ok(['application/json', 'application/ld+json'].includes(s.getAttribute('type')), `${page} : script dans la page`);
    }
    assert.equal(html.querySelectorAll('[onclick], [onload], [onsubmit]').length, 0, `${page} : action JavaScript dans le HTML`);
  }
});

test('mise en ligne OVH : seulement après les vérifications, accès uniquement dans les secrets GitHub', async () => {
  const { load } = await import('js-yaml');
  const texte = readFileSync('.github/workflows/site.yml', 'utf8');
  const ovh = load(texte).jobs.ovh;
  assert.equal(ovh.needs, 'verifier', 'rien ne part chez OVH si une vérification échoue');
  assert.match(ovh.if, /refs\/heads\/main/);
  const envoi = ovh.steps.find((s) => s.env && s.env.LFTP_PASSWORD);
  assert.equal(envoi.env.LFTP_PASSWORD, '${{ secrets.OVH_MOT_DE_PASSE }}');
  assert.match(envoi.run, /ssl:verify-certificate true/, 'connexion chiffrée et certificat vérifié');
  assert.match(envoi.run, /\.team-out-site/, 'sécurité contre l\'effacement du dossier d\'un autre site');
  assert.doesNotMatch(texte, /password\s*[:=]\s*["']?\w|mot_de_passe\s*[:=]\s*["']?\w/i, 'mot de passe écrit en clair');
});

test("l'adresse de test chez OVH n'est jamais indexée par Google", () => {
  assert.match(htaccess, /<If "%\{HTTP_HOST\} !~ \/\^\(www\\.\)\?team-out\\.be\$\/i">\nHeader always set X-Robots-Tag "noindex, nofollow"/);
});
