/*
 * Comportements de la page Team Out :
 *  - menu burger (téléphone) ;
 *  - carte des lieux (les lieux viennent de src/_data/lieux.yaml, insérés dans la page) ;
 *  - formulaire de devis (provisoire : pas encore relié à l'envoi d'e-mail).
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

    /* Langues : NL et EN arrivent à l'étape suivante */
    document.querySelectorAll('[data-langue]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); });
    });

    /* Carte des lieux (fond IGN belge) */
    var el = document.getElementById('carte-lieux');
    var donnees = document.getElementById('donnees-lieux');
    if (el && donnees && window.L) {
      var lieux = JSON.parse(donnees.textContent);
      var carte = L.map(el, { scrollWheelZoom: false }).setView([50.45, 5.15], 8);
      L.tileLayer('https://cartoweb.wmts.ngi.be/1.0.0/topo/default/3857/{z}/{y}/{x}.png', {
        minZoom: 7, maxZoom: 15, attribution: '© IGN-NGI'
      }).addTo(carte);
      lieux.forEach(function (r) {
        r.sites.forEach(function (s) {
          L.circleMarker([s[1], s[2]], { radius: 7, color: '#fff', weight: 2, fillColor: '#B5267E', fillOpacity: 1 }).bindTooltip(s[0]).addTo(carte);
        });
      });
    }

    /* Formulaire : provisoire */
    document.querySelectorAll('form[data-devis]').forEach(function (f) {
      f.addEventListener('submit', function (e) { e.preventDefault(); alert(f.getAttribute('data-message')); });
    });
  });
})();
