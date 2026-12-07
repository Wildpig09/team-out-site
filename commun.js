/*
 * PROTOTYPE (maquette unique) — à jeter. Petits comportements de la page :
 *  - menu burger ;
 *  - carte et liste des lieux (positions approximatives, à valider) ;
 */
(function () {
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

    /* Langues : seul le français existe dans le prototype */
    document.querySelectorAll('[data-langue]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        alert('Prototype : seule la version française existe pour l\'instant.');
      });
    });

    /* Liste des lieux par région */
    var liste = document.getElementById('liste-lieux');
    if (liste) {
      liste.innerHTML = LIEUX.map(function (r) {
        return '<div class="lieu-region"><h3>' + r.region + '</h3><p>' +
          r.sites.map(function (s) { return s[0]; }).join(', ') + '</p></div>';
      }).join('');
    }

    /* Carte des lieux (fond IGN belge) */
    var el = document.getElementById('carte-lieux');
    if (el && window.L) {
      var carte = L.map(el, { scrollWheelZoom: false }).setView([50.45, 5.15], 8);
      L.tileLayer('https://cartoweb.wmts.ngi.be/1.0.0/topo/default/3857/{z}/{y}/{x}.png', {
        minZoom: 7, maxZoom: 15, attribution: '© IGN-NGI'
      }).addTo(carte);
      LIEUX.forEach(function (r) {
        r.sites.forEach(function (s) {
          L.circleMarker([s[1], s[2]], { radius: 7, color: '#fff', weight: 2, fillColor: '#B5267E', fillOpacity: 1 }).bindTooltip(s[0]).addTo(carte);
        });
      });
    }

    /* Formulaire factice */
    document.querySelectorAll('form[data-devis]').forEach(function (f) {
      f.addEventListener('submit', function (e) { e.preventDefault(); alert('Prototype : le formulaire n\'envoie rien.'); });
    });

  });
})();
