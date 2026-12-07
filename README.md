# Team Out – site web

Site de [Team Out](https://team-out.be) : team building outdoor en Belgique (Challenge d'orientation).
Une page par langue, fabriquée par [Eleventy](https://www.11ty.dev/) à partir de textes et de données séparés de la mise en page (voir `docs/adr/0004`).

## Modifier le site

| Je veux changer… | Fichier |
|---|---|
| Un texte en français | `src/_data/textes/fr.yaml` (même nom dans `nl.yaml` et `en.yaml`) |
| L'e-mail ou le téléphone | `src/_data/contact.yaml` |
| Un lieu (ajout, retrait, position) | `src/_data/lieux.yaml` |
| Un témoignage | `src/_data/temoignages.yaml` |
| Un logo client | `src/_data/clients.yaml` + l'image dans `src/images/` |
| La présentation de l'équipe | `src/_data/equipe.yaml` |
| Une photo | remplacer le fichier dans `src/images/` en gardant le même nom |
| L'image affichée quand on partage le lien (LinkedIn, WhatsApp…) | se refait avec `node outils/images-partage.js` (reprend le titre de chaque langue) |
| Le nom ou l'adresse de la société | `src/_data/site.yaml` |
| Où mène une ancienne adresse du site WordPress | `src/_data/anciennes_adresses.yaml` |

Sur GitHub : ouvrir le fichier, cliquer sur le crayon, modifier, puis « Commit changes ». Le site est vérifié et mis à jour automatiquement.

## Pour les développeurs

- `npm install` puis `npm run serve` : aperçu local sur http://localhost:8080/fr/
- `npm test` : fabrique le site et lance les vérifications
- `node outils/serveur-local.js` : essayer le site fabriqué avec les mêmes protections que chez OVH (http://localhost:8080/fr/)
- Contrôle qualité Lighthouse (objectif 90/100 sur téléphone) : tâche `qualite` sur GitHub, réglages dans `lighthouserc.json`
- Référencement : balises de partage et données structurées dans `src/_includes/page.njk` (filtre `donneesStructurees` dans `eleventy.config.js`) ; `robots.txt`, `sitemap.xml` et `llms.txt` sont fabriqués depuis les mêmes données. L'aperçu GitHub Pages (variable `CHEMIN_BASE`) est automatiquement marqué « ne pas indexer ».
- Formulaire de devis : script `src/devis.njk` (devient `devis.php`, PHP 8.1 minimum). Ses réglages (adresses de destination et d'expédition) sont dans `team-out-config.php`, à placer chez OVH un dossier au-dessus du site : modèle dans `serveur/team-out-config.exemple.php`. Tests : `tests/formulaire.test.js` (sautés si PHP est absent, obligatoires sur GitHub).
- Serveur OVH : `src/htaccess.njk` devient `.htaccess` (https obligatoire, protections, cache, redirections des anciennes adresses) ; `serveur/.ovhconfig` fixe la version de PHP. Tests : `tests/serveur.test.js`.
- Mise en page : `src/_includes/` (une section par fichier), styles : `src/assets/css/site.css`, comportements : `src/assets/js/site.js`
- Mise en ligne chez OVH : automatique après les vérifications (tâche `ovh` de `.github/workflows/site.yml`), une fois les accès réglés ; guide : `docs/mise-en-ligne-ovh.md`.
- Vocabulaire : `GLOSSARY.md` ; décisions : `docs/adr/`
