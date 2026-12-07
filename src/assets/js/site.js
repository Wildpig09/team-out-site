/*
 * Comportements de la page Team Out :
 *  - menu burger (téléphone) ;
 *  - sélecteur de langue qui garde la section affichée ;
 *  - carte des lieux (les lieux viennent de src/_data/lieux.yaml, insérés dans la page) ;
 *  - formulaire de devis : envoi sans recharger la page (sans JavaScript, le formulaire s'envoie normalement).
 */
(function () {
  document.addEventListener('DOMContentLoaded', function () {
    /* Menu burger */
    var bouton = document.querySelector('[data-burger]');
    var menu = document.querySelector('[data-menu]');
    if (bouton && menu) {
      bouton.addEventListener('click', function () {
        var ouvert = menu.classList.toggle('ouvert');
        bouton.setAttribute('aria-expanded', ouvert);
      });
      menu.querySelectorAll('a[href^="#"]').forEach(function (a) {
        a.addEventListener('click', function () { menu.classList.remove('ouvert'); bouton.setAttribute('aria-expanded', false); });
      });
    }

    /* Changer de langue en restant sur la même section (les ancres sont les mêmes dans les trois langues) */
    document.querySelectorAll('[data-langue]').forEach(function (a) {
      a.addEventListener('click', function () {
        if (location.hash) a.href = a.href.split('#')[0] + location.hash;
      });
    });

    /* Carte des lieux (fond IGN belge) : chargée seulement à l'approche de la section, pour alléger la page. */
    var el = document.getElementById('carte-lieux');
    var donnees = document.getElementById('donnees-lieux');
    // La carte est rangée à côté de ce script : assets/js/site.js -> assets/carte/leaflet.js (marche aussi dans un sous-dossier).
    var script = document.querySelector('script[data-site]');
    var dossierCarte = script ? script.src.replace(/js\/site\.js.*$/, 'carte/') : '';
    if (el && donnees && script) {
      var charger = function () {
        var css = document.createElement('link');
        css.rel = 'stylesheet';
        css.href = dossierCarte + 'leaflet.css';
        document.head.appendChild(css);
        var js = document.createElement('script');
        js.src = dossierCarte + 'leaflet.js';
        js.onload = function () { afficherCarte(el, JSON.parse(donnees.textContent)); };
        document.head.appendChild(js);
      };
      if ('IntersectionObserver' in window) {
        var obs = new IntersectionObserver(function (entrees) {
          if (entrees[0].isIntersecting) { obs.disconnect(); charger(); }
        }, { rootMargin: '400px' });
        obs.observe(el);
      } else {
        charger();
      }
    }

    /* Formulaire de devis : envoi en arrière-plan, message dans la langue de la page, saisie conservée en cas de souci. */
    document.querySelectorAll('form[data-devis]').forEach(function (f) {
      var debut = Date.now(); // le serveur ignore les formulaires remplis en quelques millisecondes (robots)
      var statut = f.querySelector('[data-statut]');
      var bouton = f.querySelector('button');
      var afficher = function (classe, texte) {
        statut.className = 'devis-statut plein ' + classe;
        statut.textContent = texte;
        statut.hidden = false;
      };
      f.addEventListener('submit', function (e) {
        if (!window.fetch || !window.FormData) return;
        e.preventDefault();
        var donnees = new FormData(f);
        donnees.set('duree', String(Date.now() - debut));
        bouton.disabled = true;
        afficher('attente', f.getAttribute('data-envoi'));
        fetch(f.action, { method: 'POST', body: donnees, headers: { Accept: 'application/json' } })
          .then(function (r) { return r.json(); })
          .then(function (reponse) {
            f.querySelectorAll('[aria-invalid]').forEach(function (c) { c.removeAttribute('aria-invalid'); });
            (reponse.champs || []).forEach(function (nom) {
              if (f.elements[nom]) f.elements[nom].setAttribute('aria-invalid', 'true');
            });
            afficher(reponse.statut === 'ok' ? 'ok' : 'erreur', reponse.message);
            if (reponse.statut === 'ok') { f.reset(); debut = Date.now(); }
            else if (reponse.champs && reponse.champs.length && f.elements[reponse.champs[0]]) f.elements[reponse.champs[0]].focus();
          })
          .catch(function () { afficher('erreur', f.getAttribute('data-erreur')); })
          .then(function () { bouton.disabled = false; });
      });
    });
  });

  function afficherCarte(el, lieux) {
    // Sur écran tactile, un doigt fait défiler la page (la carte ne le « capture » pas) ; on zoome avec deux doigts ou les boutons.
    var tactile = window.matchMedia('(pointer: coarse)').matches;
    var carte = L.map(el, { scrollWheelZoom: false, dragging: !tactile, tap: false }).setView([50.45, 5.15], 8);
    L.tileLayer('https://cartoweb.wmts.ngi.be/1.0.0/topo/default/3857/{z}/{y}/{x}.png', {
      minZoom: 7, maxZoom: 15, attribution: '© IGN-NGI'
    }).addTo(carte);
    lieux.forEach(function (r) {
      r.sites.forEach(function (s) {
        L.circleMarker([s[1], s[2]], { radius: 7, color: '#fff', weight: 2, fillColor: '#B5267E', fillOpacity: 1 }).bindTooltip(s[0]).addTo(carte);
      });
    });
  }
})();
