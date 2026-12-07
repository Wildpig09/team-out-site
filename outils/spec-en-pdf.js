#!/usr/bin/env node
/*
 * Transforme un cahier des charges Markdown en PDF aux couleurs de Team Out.
 *
 *   node outils/spec-en-pdf.js .scratch/site/spec.md
 *
 * Produit spec.pdf à côté du fichier .md. Utilise Google Chrome (déjà installé) pour imprimer en PDF.
 * Aucune dépendance à installer. Le PDF reste à côté du .md (dossier privé .scratch, non publié).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const source = process.argv[2];
if (!source) { console.error('Usage : node outils/spec-en-pdf.js <fichier.md>'); process.exit(1); }
const md = fs.readFileSync(source, 'utf8').replace(/\r\n/g, '\n');
const racine = path.resolve(import.meta.dirname, '..');
const sortie = source.replace(/\.md$/i, '.pdf');

/* ---------- Petit lecteur Markdown (titres, listes imbriquées, paragraphes, gras, code, liens) ---------- */
const echapper = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function enLigne(t) {
  t = echapper(t);
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?![*\w])/g, '$1<em>$2</em>');
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  // « En tant qu'organisateur, » -> étiquette colorée
  t = t.replace(/^En tant (?:que |qu'|qu’)([^,]+),/, (m, a) => '<span class="acteur">' + a.charAt(0).toUpperCase() + a.slice(1) + '</span>');
  return t;
}

function lireBlocs(lignes) {
  const blocs = [];
  let i = 0;
  const indent = (l) => l.match(/^ */)[0].length;
  const estItem = (l) => /^\s*(?:[-*]|\d+\.)\s+/.test(l);

  function lireListe(niveau) {
    const ordonnee = /^\s*\d+\./.test(lignes[i]);
    const items = [];
    while (i < lignes.length) {
      const l = lignes[i];
      if (!l.trim()) { // ligne vide : on continue seulement si la liste reprend ensuite
        let j = i + 1; while (j < lignes.length && !lignes[j].trim()) j++;
        if (j < lignes.length && estItem(lignes[j]) && indent(lignes[j]) >= niveau) { i = j; continue; }
        break;
      }
      const ind = indent(l);
      if (ind < niveau) break;
      if (ind > niveau && estItem(l)) { items[items.length - 1].enfants.push(lireListe(ind)); continue; }
      if (estItem(l) && ind === niveau) {
        const m = l.match(/^\s*(?:[-*]|(\d+)\.)\s+(.*)$/);
        items.push({ num: m[1], texte: m[2], enfants: [] });
        i++; continue;
      }
      if (items.length && ind > niveau) { items[items.length - 1].texte += ' ' + l.trim(); i++; continue; }
      break;
    }
    return { type: 'liste', ordonnee, items };
  }

  while (i < lignes.length) {
    const l = lignes[i];
    if (!l.trim()) { i++; continue; }
    const t = l.match(/^(#{1,3})\s+(.*)$/);
    if (t) { blocs.push({ type: 'h' + t[1].length, texte: t[2] }); i++; continue; }
    if (estItem(l)) { blocs.push(lireListe(indent(l))); continue; }
    let p = l.trim(); i++;
    while (i < lignes.length && lignes[i].trim() && !/^#/.test(lignes[i]) && !estItem(lignes[i])) { p += ' ' + lignes[i].trim(); i++; }
    blocs.push({ type: 'p', texte: p });
  }
  return blocs;
}

function listeHtml(b) {
  const tag = b.ordonnee ? 'ol' : 'ul';
  return `<${tag}>` + b.items.map((it) =>
    `<li${it.num ? ` value="${it.num}"` : ''}>${enLigne(it.texte)}${it.enfants.map(listeHtml).join('')}</li>`).join('') + `</${tag}>`;
}

/* ---------- Mise en forme ---------- */
const blocs = lireBlocs(md.split('\n'));
const titre = (blocs.find((b) => b.type === 'h1') || { texte: 'Cahier des charges' }).texte;
let [titrePrincipal, sousTitre] = titre.split(/\s+–\s+/);
// « Cahier des charges – Site Team Out » : le type est déjà affiché, on garde le sujet comme titre.
if (sousTitre && /^cahier des charges$/i.test(titrePrincipal.trim())) { titrePrincipal = sousTitre; sousTitre = ''; }
let statut = '', miseAJour = '';
const intro = [];
const corps = [];
const sommaire = [];
let section = null;
for (const b of blocs) {
  if (b.type === 'h1') continue;
  if (b.type === 'p' && /^Status:/i.test(b.texte)) { statut = b.texte.replace(/^Status:\s*/i, ''); continue; }
  if (b.type === 'p' && /^Dernière mise à jour/i.test(b.texte)) { miseAJour = b.texte.replace(/^Dernière mise à jour\s*:\s*/i, ''); continue; }
  if (b.type === 'h2') {
    if (section) corps.push('</section>');
    section = b.texte; const n = sommaire.length + 1; sommaire.push(b.texte);
    const classe = /hors p/i.test(b.texte) ? ' hors' : /^notes/i.test(b.texte) ? ' notes' : /user stories/i.test(b.texte) ? ' besoins' : '';
    corps.push(`<section class="sec${classe}"><h2><span class="num">${String(n).padStart(2, '0')}</span>${enLigne(b.texte === 'User stories' ? 'Les besoins, un par un' : b.texte)}</h2>`);
    if (b.texte === 'User stories') sommaire[n - 1] = 'Les besoins, un par un';
    continue;
  }
  if (b.type === 'h3') { corps.push(`<h3>${enLigne(b.texte)}</h3>`); continue; }
  if (b.type === 'p' && !section) { intro.push(`<p class="sources">${enLigne(b.texte)}</p>`); continue; }
  if (b.type === 'p') { corps.push(`<p>${enLigne(b.texte)}</p>`); continue; }
  if (b.type === 'liste') corps.push(listeHtml(b));
}
if (section) corps.push('</section>');

const fichierUrl = (p) => 'file:///' + path.resolve(racine, p).replace(/\\/g, '/');
const nbBesoins = (md.match(/^\d+\.\s+En tant/gm) || []).length;
// Un cahier des charges contient des besoins « En tant que… ». Sinon (rapport, audit…), le type vient du titre :
// « Audit des mots-clés : ce que cherchent… » -> type « Audit des mots-clés », titre « Ce que cherchent… ».
const estCahier = nbBesoins > 0;
let typeDocument = 'Cahier des charges';
if (!estCahier) {
  const m = titrePrincipal.match(/^(.+?)\s:\s(.+)$/);
  typeDocument = m ? m[1] : 'Document';
  if (m) titrePrincipal = m[2].charAt(0).toUpperCase() + m[2].slice(1);
}

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${echapper(titre)}</title>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  :root{--anthracite:#58595B;--fonce:#47484A;--vert:#9EBA40;--vert-clair:#C5DB7A;--creme:#F7F6EE;--creme-2:#EEEFE6;--encre:#1E1F20;--texte:#4F5254;--ligne:#E2E1D6;--magenta:#B5267E}
  @page{size:A4;margin:18mm 16mm 20mm;
    @bottom-left{content:"Team Out · ${echapper(titrePrincipal)}";font:9px Inter,sans-serif;color:#8B8D8F}
    @bottom-right{content:counter(page);font:600 9px Inter,sans-serif;color:#B5267E}}
  @page couverture{margin:0;@bottom-left{content:none}@bottom-right{content:none}}
  *{box-sizing:border-box}
  body{margin:0;font:10.5pt/1.55 Inter,system-ui,sans-serif;color:var(--texte);-webkit-print-color-adjust:exact;print-color-adjust:exact}
  h1,h2,h3{font-family:"Space Grotesk",sans-serif;color:var(--encre);letter-spacing:-.01em;line-height:1.15}
  strong{color:var(--encre)}
  code{font:9pt ui-monospace,Consolas,monospace;background:var(--creme-2);padding:1px 4px;border-radius:4px}
  a{color:var(--magenta)}

  .couverture{page:couverture;height:297mm;background:var(--anthracite);color:#E9EAE6;padding:26mm 22mm;position:relative;overflow:hidden;display:flex;flex-direction:column}
  .couverture svg.relief{position:absolute;right:-60mm;top:-30mm;width:200mm;fill:none;stroke:#6E6F71;stroke-width:2}
  .couverture img{height:13mm;width:auto;align-self:flex-start;position:relative}
  .couverture .bas{margin-top:auto;position:relative}
  .couverture .type{color:var(--vert-clair);font-weight:600;font-size:12pt}
  .couverture h1{color:#fff;font-size:40pt;margin:4mm 0 3mm}
  .couverture .sous{font-family:"Space Grotesk";color:var(--vert);font-size:20pt;font-weight:600}
  .couverture .meta{display:flex;gap:10mm;margin-top:14mm;padding-top:6mm;border-top:1px solid rgba(255,255,255,.25);font-size:10pt}
  .couverture .meta b{display:block;color:#fff;font-family:"Space Grotesk";font-size:13pt}
  .couverture .balise{position:absolute;right:22mm;bottom:30mm;width:22mm;height:22mm}

  .sommaire{break-after:page}
  .sommaire h2{font-size:22pt;margin:0 0 8mm}
  .sommaire ol{list-style:none;padding:0;margin:0;counter-reset:s}
  .sommaire li{display:flex;align-items:baseline;gap:5mm;padding:3.2mm 0;border-bottom:1px solid var(--ligne);font-family:"Space Grotesk";font-size:13pt;color:var(--encre)}
  .sommaire li span{color:var(--magenta);font-weight:700;min-width:9mm}
  .encadre{margin-top:12mm;background:var(--creme);border-left:4px solid var(--vert);border-radius:0 8px 8px 0;padding:5mm 6mm;font-size:10pt}
  .encadre b{font-family:"Space Grotesk";color:var(--encre)}
  p.sources{font-size:9pt;color:#77797B;margin-top:5mm}

  .sec{margin-bottom:6mm}
  .sec h2{font-size:19pt;margin:0 0 5mm;padding-bottom:3mm;border-bottom:3px solid var(--vert);display:flex;align-items:center;gap:4mm;break-after:avoid}
  .sec h2 .num{display:inline-grid;place-items:center;width:11mm;height:11mm;border-radius:50%;border:2.5px solid var(--magenta);color:var(--magenta);font-size:11pt;flex:none}
  .sec{margin-top:10mm}
  .sec.besoins,.sec.besoins + .sec{break-before:page}
  h3{font-size:12.5pt;margin:7mm 0 3mm;padding-left:3mm;border-left:4px solid var(--vert);break-after:avoid}
  p{margin:0 0 3mm}
  ul,ol{margin:0 0 3mm;padding-left:6mm}
  li{margin:1.2mm 0}
  ul{list-style:none;padding-left:5mm}
  ul > li{position:relative}
  ul > li::before{content:"";position:absolute;left:-4.5mm;top:1.9mm;width:2.2mm;height:2.2mm;border-radius:50%;border:1.6px solid var(--magenta)}
  ul ul > li::before{border-color:var(--vert);width:1.8mm;height:1.8mm}

  /* Besoins : petites cartes numérotées */
  .besoins ol{list-style:none;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:2.5mm}
  .besoins ol li{counter-increment:none;background:var(--creme);border-radius:6px;padding:3mm 3.5mm;margin:0;font-size:9.5pt;break-inside:avoid;position:relative;padding-left:11mm}
  .besoins ol li::before{content:attr(value);position:absolute;left:3mm;top:3mm;font:700 9pt "Space Grotesk";color:var(--magenta)}
  .acteur{display:inline;background:var(--anthracite);color:#fff;font-size:8pt;font-weight:600;border-radius:99px;padding:.3mm 2.5mm;margin-right:1.5mm;box-decoration-break:clone;-webkit-box-decoration-break:clone}

  /* Hors périmètre : croix grises */
  .hors ul > li::before{content:"✕";border:none;width:auto;height:auto;top:0;left:-5mm;color:#A3A5A7;font-size:9pt}
  /* Notes : encadrés */
  .notes > ul > li{background:var(--creme);border-radius:8px;padding:3.5mm 4mm 3.5mm 5mm;margin:0 0 3mm -5mm;break-inside:avoid}
  .notes > ul > li::before{display:none}
</style></head><body>

<section class="couverture">
  <svg class="relief" viewBox="0 0 800 600" aria-hidden="true"><path d="M60 520C160 380 120 220 260 160S520 220 600 120 760 40 780-20"/><path d="M140 600C230 470 210 310 330 250S560 300 650 200 790 110 820 60"/><path d="M220 640C300 540 300 400 400 340S600 380 700 280 820 180 860 140"/></svg>
  <img src="${fichierUrl('src/images/logo-negatif.png')}" alt="Team Out">
  <div class="bas">
    <div class="type">${echapper(typeDocument)}</div>
    <h1>${echapper(titrePrincipal)}</h1>
    ${sousTitre ? `<div class="sous">${echapper(sousTitre)}</div>` : ''}
    <div class="meta">
      <div><b>${new Date().toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' })}</b>Date du document</div>
      ${estCahier ? `<div><b>${nbBesoins}</b>besoins décrits</div>
      <div><b>${statut === 'ready-for-agent' ? 'Prêt à développer' : echapper(statut || 'Brouillon')}</b>Statut</div>` : ''}
    </div>
  </div>
  <svg class="balise" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18" fill="none" stroke="#D45AA6" stroke-width="3"/><circle cx="22" cy="22" r="10" fill="none" stroke="#D45AA6" stroke-width="3"/></svg>
</section>

<section class="sommaire">
  <h2>Au sommaire</h2>
  <ol>${sommaire.map((s, n) => `<li><span>${String(n + 1).padStart(2, '0')}</span>${enLigne(s)}</li>`).join('')}</ol>
  ${miseAJour ? `<div class="encadre"><b>Dernière mise à jour</b><br>${enLigne(miseAJour)}</div>` : ''}
  ${intro.join('')}
</section>

${corps.join('\n')}
</body></html>`;

/* ---------- Impression en PDF avec Chrome ---------- */
const tmp = path.join(path.dirname(path.resolve(source)), '.spec-pdf.html');
fs.writeFileSync(tmp, html);
const chromes = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome'
];
const chrome = chromes.find((c) => fs.existsSync(c));
if (!chrome) { console.error('Google Chrome introuvable.'); process.exit(1); }
try {
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--no-pdf-header-footer',
    '--virtual-time-budget=8000', '--print-to-pdf=' + path.resolve(sortie), 'file:///' + tmp.replace(/\\/g, '/')], { stdio: 'ignore' });
} finally { fs.unlinkSync(tmp); }
console.log('PDF créé : ' + sortie);
