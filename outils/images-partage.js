#!/usr/bin/env node
/*
 * Fabrique les images d'aperçu de partage (1200 × 630) : celles qu'affichent LinkedIn, WhatsApp, Teams…
 * quand on colle un lien vers le site. Une image par langue, avec le titre de la page d'accueil.
 *
 * Utilisation : node outils/images-partage.js
 * Résultat : src/images/partage-fr.jpg, partage-nl.jpg, partage-en.jpg (à relancer si le titre ou la photo change).
 * Utilise Google Chrome (déjà installé) pour dessiner l'image, puis sharp pour la compresser en JPEG.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { load as lireYaml } from 'js-yaml';
import sharp from 'sharp';

const racine = resolve(import.meta.dirname, '..');
const fichier = (...p) => pathToFileURL(join(racine, ...p)).href;
const site = lireYaml(readFileSync(join(racine, 'src/_data/site.yaml'), 'utf8'));

const chrome = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome'
].find((c) => existsSync(c));
if (!chrome) { console.error('Google Chrome introuvable.'); process.exit(1); }

const dossier = mkdtempSync(join(tmpdir(), 'partage-'));
for (const langue of site.langues) {
  const t = lireYaml(readFileSync(join(racine, `src/_data/textes/${langue}.yaml`), 'utf8'));
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:SG;src:url(${fichier('node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2')})}
@font-face{font-family:IN;src:url(${fichier('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')})}
html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{display:grid;grid-template-columns:640px 560px;background:#58595B;color:#fff;font-family:IN}
.texte{padding:64px 56px;display:flex;flex-direction:column;justify-content:space-between}
img.logo{width:250px}
.surtitre{color:#C5DB7A;font:600 22px SG;letter-spacing:.04em;text-transform:uppercase;margin-bottom:18px}
h1{font:700 60px/1.05 SG;margin:0;letter-spacing:-.01em}
h1 em{font-style:normal;color:#9EBA40}
.site{font:500 24px IN;color:#E9EAE6}
.photo{background:url(${fichier('src/images/hero-carte.jpg')}) center/cover}
</style></head><body>
<div class="texte"><img class="logo" src="${fichier('src/images/logo-negatif.png')}" alt="">
<div><div class="surtitre">${t.accroche.surtitre}</div><h1>${t.accroche.titre}</h1></div>
<div class="site">${site.url.replace('https://', '')}</div></div>
<div class="photo"></div></body></html>`;
  const page = join(dossier, `${langue}.html`);
  const png = join(dossier, `${langue}.png`);
  writeFileSync(page, html);
  execFileSync(chrome, ['--headless', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    `--user-data-dir=${join(dossier, 'chrome')}`, '--window-size=1200,630', '--virtual-time-budget=3000',
    `--screenshot=${png}`, pathToFileURL(page).href], { stdio: 'ignore' });
  const sortie = join(racine, `src/images/partage-${langue}.jpg`);
  await sharp(png).resize(1200, 630).jpeg({ quality: 82, mozjpeg: true }).toFile(sortie);
  console.log('Image créée :', sortie);
}
rmSync(dossier, { recursive: true, force: true });
