/*
 * PROTOTYPE v2 — à jeter. Code partagé par les trois variantes :
 *  - menu burger ;
 *  - carte et liste des lieux (positions approximatives) ;
 *  - bascule « sur-mesure discret / visible » (paramètre ?sm=visible) ;
 *  - barre flottante pour changer de variante (flèches ← →).
 */
(function () {
  var params = new URLSearchParams(location.search);
  var sm = params.get('sm') === 'visible' ? 'visible' : 'discret';
  document.documentElement.setAttribute('data-sm', sm);

  /* ---------- Lieux (positions approximatives, à valider) ---------- */
  var LIEUX = [
    { region: 'Bruxelles', sites: [
      ['Bois de la Cambre', 50.809, 4.379], ['Parc de Woluwe', 50.835, 4.435], ['Jette', 50.887, 4.309],
      ['Parc Josaphat (Schaerbeek)', 50.861, 4.383], ['Centre de Bruxelles', 50.846, 4.352]] },
    { region: 'Brabant wallon', sites: [
      ['La Hulpe', 50.722, 4.487], ['Genval', 50.722, 4.514], ['Louvain-la-Neuve', 50.672, 4.585], ['Ittre', 50.641, 4.264]] },
    { region: 'Namur et Hainaut', sites: [
      ['Citadelle de Namur', 50.459, 4.862], ['Malonne', 50.441, 4.793], ['Chevetogne', 50.223, 5.117],
      ['Nismes', 50.074, 4.553], ['Loverval', 50.377, 4.476]] },
    { region: 'Liège', sites: [
      ['Sart-Tilman', 50.580, 5.583], ['Esneux', 50.531, 5.572], ['Domaine de Palogne', 50.414, 5.552],
      ['Limbourg', 50.612, 5.941], ['Eupen', 50.629, 6.034]] },
    { region: 'Ardenne', sites: [
      ['Engreux', 50.132, 5.752], ['Champlon', 50.105, 5.505], ['Marche-en-Famenne', 50.227, 5.344],
      ['Vielsalm', 50.284, 5.916], ['Baraque de Fraiture', 50.250, 5.735]] },
    { region: 'Cantons de l\'Est', sites: [
      ['Botrange', 50.501, 6.093], ['Saint-Vith', 50.283, 6.127], ['Rodt', 50.299, 6.083], ['Worriken', 50.424, 6.207]] }
  ];

  function construireListe(el) {
    el.innerHTML = LIEUX.map(function (r) {
      return '<div class="lieu-region"><h3>' + r.region + '</h3><p>' +
        r.sites.map(function (s) { return s[0]; }).join(', ') + '</p></div>';
    }).join('');
  }

  function construireCarte(el, couleur) {
    if (!window.L) { el.innerHTML = '<p style="padding:20px">Carte indisponible (hors ligne).</p>'; return; }
    var carte = L.map(el, { scrollWheelZoom: false, attributionControl: true }).setView([50.45, 5.15], 8);
    // Fond de carte de l'IGN belge (fonctionne aussi en ouvrant le fichier en local).
    L.tileLayer('https://cartoweb.wmts.ngi.be/1.0.0/topo/default/3857/{z}/{y}/{x}.png', {
      minZoom: 7, maxZoom: 15, attribution: '© IGN-NGI'
    }).addTo(carte);
    LIEUX.forEach(function (r) {
      r.sites.forEach(function (s) {
        L.circleMarker([s[1], s[2]], { radius: 8, color: couleur || '#B5267E', weight: 3, fillOpacity: 0 })
          .bindTooltip(s[0]).addTo(carte);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    /* Menu burger */
    var bouton = document.querySelector('[data-burger]');
    var menu = document.querySelector('[data-menu]');
    if (bouton && menu) {
      bouton.addEventListener('click', function () {
        var ouvert = menu.classList.toggle('ouvert');
        bouton.setAttribute('aria-expanded', ouvert);
        document.body.classList.toggle('menu-ouvert', ouvert);
      });
      menu.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () {
          menu.classList.remove('ouvert'); bouton.setAttribute('aria-expanded', false);
          document.body.classList.remove('menu-ouvert');
        });
      });
    }

    /* Langues : seul le français existe dans le prototype */
    document.querySelectorAll('[data-langue]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        alert('Prototype : seule la version française existe pour l\'instant. Le néerlandais et l\'anglais viendront avec le vrai site.');
      });
    });

    /* Lieux */
    var liste = document.getElementById('liste-lieux');
    if (liste) construireListe(liste);
    var carte = document.getElementById('carte-lieux');
    if (carte) construireCarte(carte, carte.getAttribute('data-couleur'));

    /* Formulaire factice */
    document.querySelectorAll('form[data-devis]').forEach(function (f) {
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        alert('Prototype : le formulaire n\'envoie rien.');
      });
    });

    construireBarre();
  });

  /* ---------- Barre de prototype ---------- */
  var VARIANTES = [
    { cle: 'A', nom: 'Clair & structuré', fichier: 'variante-a.html' },
    { cle: 'B', nom: 'Nature & éditorial', fichier: 'variante-b.html' },
    { cle: 'C', nom: 'Anthracite (design JF)', fichier: 'variante-c.html' }
  ];
  var actuel = Math.max(0, VARIANTES.findIndex(function (v) { return location.pathname.indexOf(v.fichier) !== -1; }));

  function url(fichier, smValeur) {
    return fichier + (smValeur === 'visible' ? '?sm=visible' : '') + location.hash;
  }
  function aller(delta) {
    var i = (actuel + delta + VARIANTES.length) % VARIANTES.length;
    location.href = url(VARIANTES[i].fichier, sm);
  }

  function construireBarre() {
    var barre = document.createElement('div');
    barre.className = 'barre-prototype';
    barre.innerHTML =
      '<button type="button" data-p="-1" title="Variante précédente (←)">←</button>' +
      '<span>Prototype · ' + VARIANTES[actuel].cle + ' · ' + VARIANTES[actuel].nom + '</span>' +
      '<button type="button" data-p="1" title="Variante suivante (→)">→</button>' +
      '<button type="button" data-sm-bascule class="bascule">Sur-mesure : <b>' + (sm === 'visible' ? 'visible' : 'discret') + '</b> ⇄</button>';
    barre.querySelectorAll('[data-p]').forEach(function (b) {
      b.addEventListener('click', function () { aller(parseInt(b.getAttribute('data-p'), 10)); });
    });
    barre.querySelector('[data-sm-bascule]').addEventListener('click', function () {
      location.href = url(VARIANTES[actuel].fichier, sm === 'visible' ? 'discret' : 'visible');
    });
    var style = document.createElement('style');
    style.textContent =
      '.barre-prototype{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:4px;' +
      'padding:4px;border-radius:999px;background:#111;color:#fff;font:600 12px/1 system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35);' +
      'border:2px dashed #ff3d7f;max-width:calc(100vw - 16px);white-space:nowrap}' +
      '.barre-prototype button{all:unset;cursor:pointer;min-width:30px;height:30px;padding:0 6px;border-radius:999px;display:grid;place-items:center;background:#2a2a2a;font-size:13px}' +
      '.barre-prototype .bascule{padding:0 12px;background:#ff3d7f}' +
      '.barre-prototype span{padding:0 8px;overflow:hidden;text-overflow:ellipsis}' +
      '@media (max-width:899px){.barre-prototype{bottom:86px}}' +
      '@media (max-width:600px){.barre-prototype span{display:none}}';
    document.head.appendChild(style);
    document.body.appendChild(barre);
  }

  document.addEventListener('keydown', function (e) {
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (e.key === 'ArrowLeft') aller(-1);
    if (e.key === 'ArrowRight') aller(1);
  });
})();
