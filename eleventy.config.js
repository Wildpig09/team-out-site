// Configuration d'Eleventy : fabrique le site dans _site/ à partir de src/.
import { load as lireYaml } from 'js-yaml';
import { HtmlBasePlugin } from '@11ty/eleventy';
import { eleventyImageTransformPlugin } from '@11ty/eleventy-img';

export default function (config) {
  // Les fichiers de textes et de données sont en YAML (plus lisible que le JSON).
  config.addDataExtension('yaml', (contenu) => lireYaml(contenu));

  // Copiés tels quels dans le site.
  config.addPassthroughCopy({ 'src/images': 'images' });
  config.addPassthroughCopy({ 'src/assets': 'assets' });
  // Polices et carte servies par le site lui-même (rien n'est chargé chez Google ou sur un autre site).
  config.addPassthroughCopy({
    'node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2': 'assets/polices/space-grotesk.woff2',
    'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2': 'assets/polices/inter.woff2',
    'node_modules/leaflet/dist/leaflet.js': 'assets/carte/leaflet.js',
    'node_modules/leaflet/dist/leaflet.css': 'assets/carte/leaflet.css'
  });

  // Photos : chaque <img> devient automatiquement une image en plusieurs tailles et formats légers (AVIF, WebP).
  // Par défaut chargée au fil du défilement ; l'image d'accroche demande loading="eager" dans la mise en page.
  config.addPlugin(eleventyImageTransformPlugin, {
    formats: ['avif', 'webp', 'auto'],
    widths: [480, 960, 1600],
    urlPath: '/images/optimisees/',
    outputDir: '_site/images/optimisees/',
    htmlOptions: {
      imgAttributes: { loading: 'lazy', decoding: 'async', sizes: '(min-width: 900px) 560px, 100vw' }
    }
  });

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
