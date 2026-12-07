// Configuration d'Eleventy : fabrique le site dans _site/ à partir de src/.
import { load as lireYaml } from 'js-yaml';
import { HtmlBasePlugin } from '@11ty/eleventy';

export default function (config) {
  // Les fichiers de textes et de données sont en YAML (plus lisible que le JSON).
  config.addDataExtension('yaml', (contenu) => lireYaml(contenu));

  // Copiés tels quels dans le site.
  config.addPassthroughCopy({ 'src/images': 'images' });
  config.addPassthroughCopy({ 'src/assets': 'assets' });

  // Permet de publier le site dans un sous-dossier (aperçu GitHub Pages) sans changer les liens.
  config.addPlugin(HtmlBasePlugin);

  // Texte dans la langue de la page : un champ { fr, nl, en } -> la bonne version (repli : français).
  config.addFilter('traduire', (valeur, langue) => {
    if (valeur == null || typeof valeur !== 'object') return valeur;
    return valeur[langue] ?? valeur.fr;
  });

  // Données de la carte des lieux pour le JavaScript de la page.
  config.addFilter('lieuxJson', (lieux, langue) => JSON.stringify(
    lieux.map((r) => ({ region: r.region[langue] ?? r.region.fr, sites: r.sites.map((s) => [s.nom, s.lat, s.lng]) }))
  ).replace(/</g, '\\u003c'));

  return {
    dir: { input: 'src', includes: '_includes', data: '_data', output: '_site' },
    pathPrefix: process.env.CHEMIN_BASE || '/',
    templateFormats: ['njk', 'md'],
    htmlTemplateEngine: 'njk'
  };
}
