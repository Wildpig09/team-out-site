#!/usr/bin/env node
/*
 * Petit serveur pour essayer le site fabriqué comme s'il était chez OVH : il envoie la même politique de contenu
 * (protections lues dans _site/.htaccess). Sert aux contrôles de qualité Lighthouse sur GitHub.
 *
 * Utilisation : node outils/serveur-local.js [dossier=_site] [port=8080]   puis ouvrir http://localhost:8080/fr/
 * (Le formulaire de devis n'envoie rien ici : il faut PHP, présent seulement chez OVH.)
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const racine = resolve(process.argv[2] || '_site');
const port = Number(process.argv[3] || 8080);
// En local, pas de https : on retire seulement la consigne « passer en https ».
const csp = readFileSync(join(racine, '.htaccess'), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1].replace('; upgrade-insecure-requests', '');
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml'
};

createServer((req, res) => {
  let fichier = join(racine, decodeURIComponent(req.url.split('?')[0]));
  if (!fichier.startsWith(racine)) { res.writeHead(403); return res.end(); }
  if (existsSync(fichier) && statSync(fichier).isDirectory()) fichier = join(fichier, 'index.html');
  const trouve = existsSync(fichier);
  if (!trouve) fichier = join(racine, '404.html');
  res.writeHead(trouve ? 200 : 404, {
    'Content-Type': types[extname(fichier)] || 'application/octet-stream',
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  createReadStream(fichier).pipe(res);
}).listen(port, () => console.log(`Site disponible sur http://localhost:${port}/fr/`));
