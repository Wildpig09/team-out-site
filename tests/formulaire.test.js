// Tests du script du formulaire de devis (_site/devis.php) : on lui envoie de vraies demandes, comme un visiteur.
// Il faut PHP (présent sur GitHub Actions). Sans PHP sur l'ordinateur, ces tests sont simplement sautés.
// Les e-mails ne partent pas : le réglage « fichier_test » les écrit dans un fichier qu'on relit.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PHP = process.env.PHP || 'php';
const phpPresent = spawnSync(PHP, ['-v']).status === 0;
// Sur GitHub Actions (CI), PHP est obligatoire : on ne saute jamais ces tests en silence.
if (!phpPresent && process.env.CI) throw new Error('PHP introuvable sur le serveur de vérification');
const sauter = phpPresent ? false : 'PHP absent sur cet ordinateur : tests faits sur GitHub Actions';

const PORT = 8765;
const ADRESSE = `http://127.0.0.1:${PORT}/devis.php`;
let serveur;
let dossier;
let fichierMails;

const valide = {
  langue: 'nl', contact: 'Jan Peeters', organisation: 'Voorbeeld NV', email: 'jan@voorbeeld.be',
  telephone: '+32 470 00 00 00', participants: '40 tot 80', periode: 'mei 2027', region: 'Namen',
  projet: 'Teamdag voor 60 collega\'s.\nGraag een namiddag.', accord: 'on', site_web: '', duree: '20000'
};

async function envoyer(champs, json = true) {
  const r = await fetch(ADRESSE, {
    method: 'POST',
    body: new URLSearchParams(champs),
    headers: json ? { Accept: 'application/json' } : {}
  });
  return { code: r.status, corps: json ? await r.json() : await r.text() };
}

const mails = () => (existsSync(fichierMails) ? readFileSync(fichierMails, 'utf8').split('=====FIN=====').filter((m) => m.trim()) : []);
const sujet = (mail) => Buffer.from(mail.match(/^Subject: =\?UTF-8\?B\?(.*)\?=$/m)[1], 'base64').toString('utf8');

before(async () => {
  if (!phpPresent) return;
  assert.ok(existsSync('_site/devis.php'), 'lancer npm test (le site doit être fabriqué)');
  assert.equal(spawnSync(PHP, ['-l', '_site/devis.php']).status, 0, 'erreur de syntaxe PHP');
  dossier = mkdtempSync(join(tmpdir(), 'devis-'));
  fichierMails = join(dossier, 'mails.txt');
  const config = join(dossier, 'config.php');
  const reglages = JSON.stringify({
    destinataire: 'info@team-out.be', expediteur: 'site@team-out.be', limite_par_heure: 3, delai_minimum: 3,
    dossier_limites: join(dossier, 'limites'), fichier_test: fichierMails
  });
  writeFileSync(config, `<?php return json_decode(<<<'JSON'\n${reglages}\nJSON, true);\n`);
  serveur = spawn(PHP, ['-S', `127.0.0.1:${PORT}`, '-t', '_site'], { env: { ...process.env, TEAM_OUT_CONFIG: config }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { await fetch(ADRESSE); return; } catch { await new Promise((ok) => setTimeout(ok, 100)); }
  }
  throw new Error('le serveur PHP ne démarre pas');
});

after(() => {
  serveur?.kill();
  if (dossier) rmSync(dossier, { recursive: true, force: true });
});

test('une demande correcte part vers info@team-out.be, avec « Répondre à » le visiteur et la langue dans le sujet', { skip: sauter }, async () => {
  const r = await envoyer(valide);
  assert.equal(r.code, 200);
  assert.equal(r.corps.statut, 'ok');
  assert.match(r.corps.message, /Bedankt/);
  const [mail] = mails();
  assert.match(mail, /^To: info@team-out\.be$/m);
  assert.match(mail, /^Reply-To: jan@voorbeeld\.be$/m);
  assert.match(mail, /^From: .* <site@team-out\.be>$/m);
  assert.equal(sujet(mail), '[Devis NL] Voorbeeld NV – 40 tot 80');
  for (const texte of ['Jan Peeters', '+32 470 00 00 00', 'mei 2027', 'Namen', 'Graag een namiddag.']) assert.ok(mail.includes(texte), texte);
});

test('un champ obligatoire manquant est signalé, dans la langue du visiteur, sans envoi', { skip: sauter }, async () => {
  const r = await envoyer({ ...valide, langue: 'fr', contact: '', participants: '20 à 40', accord: '' });
  assert.equal(r.code, 422);
  assert.deepEqual(r.corps.champs, ['contact', 'accord']);
  assert.match(r.corps.message, /^Merci de vérifier : Personne de contact, J'accepte/);
  assert.equal(mails().length, 1);
});

test('un e-mail mal tapé ou un nombre de participants inconnu est refusé', { skip: sauter }, async () => {
  const r = await envoyer({ ...valide, email: 'jan@voorbeeld', participants: '999' });
  assert.equal(r.code, 422);
  assert.deepEqual(r.corps.champs, ['email', 'participants']);
});

test('impossible d\'ajouter des destinataires cachés (injection d\'en-têtes)', { skip: sauter }, async () => {
  for (const piege of [
    { organisation: 'Voorbeeld\r\nBcc: victime@exemple.com' },
    { email: 'jan@voorbeeld.be\nBcc: victime@exemple.com' },
    { contact: 'Jan\nCc: victime@exemple.com' }
  ]) {
    const r = await envoyer({ ...valide, ...piege });
    assert.equal(r.code, 422, JSON.stringify(piege));
  }
  assert.equal(mails().length, 1);
  assert.ok(!mails().join('').includes('victime@'));
});

test('les robots sont ignorés sans le leur dire (champ piège, formulaire rempli trop vite)', { skip: sauter }, async () => {
  for (const robot of [{ site_web: 'http://spam.example' }, { duree: '400' }]) {
    const r = await envoyer({ ...valide, ...robot });
    assert.equal(r.corps.statut, 'ok', 'le robot croit que ça a marché');
  }
  assert.equal(mails().length, 1, 'mais rien n\'est envoyé');
});

test('sans JavaScript, le visiteur reçoit une page dans sa langue', { skip: sauter }, async () => {
  const r = await envoyer({ ...valide, langue: 'en', participants: '40 to 80', email: '' }, false);
  assert.equal(r.code, 422);
  assert.match(r.corps, /<html lang="en">/);
  assert.match(r.corps, /Please check: Email\./);
  assert.match(r.corps, /back button/);
  assert.match(r.corps, /href="\/en\/"/);
});

test('une visite directe de l\'adresse du script est refusée', { skip: sauter }, async () => {
  const r = await fetch(ADRESSE, { headers: { Accept: 'application/json' } });
  assert.equal(r.status, 405);
});

test('au-delà de 3 envois par heure depuis la même adresse, les demandes sont refusées', { skip: sauter }, async () => {
  assert.equal((await envoyer(valide)).code, 200); // 2e
  assert.equal((await envoyer(valide)).code, 200); // 3e
  const r = await envoyer({ ...valide, langue: 'fr', participants: '20 à 40' });
  assert.equal(r.code, 429);
  assert.match(r.corps.message, /info@team-out\.be/);
  assert.equal(mails().length, 3);
});
