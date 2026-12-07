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
  // Réglages de l'hébergement OVH (version de PHP), à la racine du site.
  config.addPassthroughCopy({ 'serveur/.ovhconfig': '.ovhconfig' });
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

  // Page légale : remplace {societe}, {email}… par les vraies données (une seule source pour les trois langues).
  config.addFilter('remplir', (texte, site, contact) => {
    const echapper = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const valeurs = {
      societe: site.societe.nom,
      numero: site.societe.numero_affiche,
      adresse: `${site.societe.rue}, ${site.societe.code_postal} ${site.societe.localite}`,
      hebergeur: site.hebergeur,
      email: `<a href="mailto:${contact.email}">${contact.email}</a>`,
      telephone: `<a href="tel:${contact.telephone.lien}">${contact.telephone.affichage}</a>`
    };
    return echapper(texte).replace(/\{(\w+)\}/g, (tout, cle) => {
      if (!(cle in valeurs)) throw new Error(`Texte légal : {${cle}} inconnu`);
      return ['email', 'telephone'].includes(cle) ? valeurs[cle] : echapper(valeurs[cle]);
    });
  });

  // Textes du formulaire de devis, dans les trois langues, pour le script PHP qui reçoit les demandes.
  config.addFilter('textesFormulaire', (textes, contact) => {
    const remplir = (x) => x.replace('{email}', contact.email).replace('{telephone}', contact.telephone.affichage);
    const resultat = {};
    for (const [langue, t] of Object.entries(textes)) {
      const c = t.devis.champs;
      resultat[langue] = {
        messages: Object.fromEntries(Object.entries(t.devis.messages).map(([k, v]) => [k, remplir(v)])),
        libelles: { contact: c.contact, organisation: c.organisation, email: c.email, telephone: c.telephone, participants: c.participants, periode: c.periode, region: c.region, projet: c.projet, accord: c.accord },
        choix: c.participants_choix
      };
    }
    // Une seule ligne, sans risque de fermer le bloc <<<'JSON' du script PHP.
    return JSON.stringify(resultat);
  });

  // Données structurées (JSON-LD) : décrivent Team Out, son offre et sa FAQ aux moteurs de recherche et aux IA.
  // Tout vient des mêmes fichiers que la page visible : la FAQ structurée est donc toujours identique à la FAQ affichée.
  config.addFilter('donneesStructurees', (t, langue, site, contact, lieux) => {
    const adresse = `${site.url}/${langue}/`;
    const organisation = {
      '@type': 'Organization',
      '@id': `${site.url}/#organisation`,
      name: 'Team Out',
      legalName: site.societe.nom,
      vatID: site.societe.tva,
      url: site.url,
      logo: `${site.url}/images/logo-horizontal.png`,
      email: contact.email,
      telephone: contact.telephone.lien,
      address: {
        '@type': 'PostalAddress',
        streetAddress: site.societe.rue,
        postalCode: site.societe.code_postal,
        addressLocality: site.societe.localite,
        addressCountry: site.societe.pays
      },
      areaServed: { '@type': 'Country', name: 'Belgium' }
    };
    const service = {
      '@type': 'Service',
      name: t.page.service,
      serviceType: 'Team building',
      description: t.page.description,
      provider: { '@id': organisation['@id'] },
      areaServed: lieux.map((r) => ({ '@type': 'Place', name: r.region[langue] ?? r.region.fr })),
      availableLanguage: ['fr', 'nl', 'en'],
      url: adresse
    };
    const faq = {
      '@type': 'FAQPage',
      url: `${adresse}#faq`,
      inLanguage: langue,
      mainEntity: t.faq.questions.map((f) => ({
        '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.r }
      }))
    };
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': [organisation, service, faq] }, null, 1);
    return json.replace(/</g, '\\u003c'); // empêche tout texte de fermer la balise <script>
  });

  // Les fichiers texte (llms.txt, robots.txt) ne sont pas du HTML : on remet les apostrophes et guillemets en clair.
  config.addTransform('texte-brut', (contenu, sortie) => {
    if (!sortie || !sortie.endsWith('.txt')) return contenu;
    return contenu.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  });

  return {
    dir: { input: 'src', includes: '_includes', data: '_data', output: '_site' },
    pathPrefix: process.env.CHEMIN_BASE || '/',
    templateFormats: ['njk', 'md'],
    htmlTemplateEngine: 'njk'
  };
}
