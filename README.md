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

Sur GitHub : ouvrir le fichier, cliquer sur le crayon, modifier, puis « Commit changes ». Le site est vérifié et mis à jour automatiquement.

## Pour les développeurs

- `npm install` puis `npm run serve` : aperçu local sur http://localhost:8080/fr/
- `npm test` : fabrique le site et lance les vérifications
- Mise en page : `src/_includes/` (une section par fichier), styles : `src/assets/css/site.css`, comportements : `src/assets/js/site.js`
- Vocabulaire : `GLOSSARY.md` ; décisions : `docs/adr/`
