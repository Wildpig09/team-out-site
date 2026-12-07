# 0004 – Eleventy : textes et données séparés de la mise en page

Date : 2026-12-07 · Statut : accepté · Précise l'ADR 0002

## Contexte

Le site existe en trois langues (FR, NL, EN) sur une seule page par langue (ADR 0003). Écrire trois pages HTML complètes à la main obligerait à répéter chaque changement de mise en page, de photo ou de lieu trois fois, avec un risque d'écart entre les langues. Les associés veulent aussi pouvoir corriger eux-mêmes un texte ou une photo, sans toucher au code.

## Décision

Le site est fabriqué par **Eleventy**, un générateur de site statique gratuit, sans compte ni service en ligne :

- une seule mise en page, découpée par section ;
- un fichier de textes par langue (YAML), avec les mêmes noms dans chaque langue ;
- des fichiers de données partagés, une seule fois pour les trois langues : coordonnées, lieux, clients, témoignages, équipe ;
- le résultat est un ensemble de pages HTML simples, publiées telles quelles.

GitHub fabrique et vérifie le site à chaque modification (GitHub Actions). Si une vérification échoue, rien n'est publié.

## Conséquences

- Une modification de mise en page, de photo ou de lieu se fait à un seul endroit.
- Les associés peuvent modifier un texte directement sur GitHub, en plus de passer par Claude Code (complète l'ADR 0002).
- Le projet dépend de Node.js et d'Eleventy pour la fabrication, mais pas pour l'hébergement : OVH ne reçoit que des fichiers HTML, CSS, JS et images.
