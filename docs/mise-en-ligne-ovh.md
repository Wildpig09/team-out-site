# Mise en ligne chez OVH : le guide pas à pas

**Pour :** Jean-François, qui gère l'hébergement OVH.
**Durée :** environ une heure pour la préparation, puis un quart d'heure le jour de la bascule.
**Principe :** le nouveau site s'installe dans un dossier à part de votre hébergement. On le teste d'abord à une adresse provisoire (nouveau.team-out.be), sans toucher au site actuel. Le jour où tout va bien, on fait pointer team-out.be vers ce dossier : c'est la bascule. Ensuite, chaque modification validée sur GitHub est vérifiée puis mise en ligne toute seule.

Les libellés de l'espace client OVH changent parfois un peu : s'ils ne correspondent pas exactement, cherchez l'équivalent.

## Ce qu'il faut savoir avant de commencer

- **Le site actuel** (ancien WordPress) est sur un autre hébergement OVH. On n'y touche pas : il reste en ligne jusqu'à la bascule et sert de solution de secours.
- **Votre autre site** n'est pas concerné : le nouveau site va dans son propre dossier. Par sécurité, la mise en ligne automatique refuse d'écrire dans un dossier qui contient déjà d'autres fichiers.
- **Aucun mot de passe n'est écrit dans le code.** Les accès sont rangés dans les « secrets » de GitHub, que personne ne peut relire, même pas les administrateurs du projet.

## Préparer un dossier et une adresse de test

Dans l'espace client OVH, ouvrez votre hébergement web.

1. **Onglet Multisite**, « Ajouter un domaine ou sous-domaine » :
   - domaine : **nouveau.team-out.be** ;
   - dossier racine : **team-out** (le dossier sera créé) ;
   - cochez **SSL** (connexion sécurisée gratuite) ;
   - si team-out.be est géré dans un autre compte OVH, OVH demande d'ajouter un enregistrement de vérification (TXT « ovhcontrol ») dans la zone DNS de team-out.be : suivez ses indications.
2. **Zone DNS de team-out.be** : si OVH ne l'a pas fait automatiquement, ajoutez une entrée pour **nouveau** qui pointe vers l'adresse IP de votre hébergement (affichée dans l'onglet « Informations générales »).
3. **Onglet FTP-SSH** : notez l'adresse du **serveur FTP** (du type `ftp.cluster0XX.hosting.ovh.net`).
4. **Si votre offre le permet**, créez un **utilisateur FTP réservé au site**, limité au dossier **team-out**. C'est le plus sûr : cet accès ne peut pas toucher votre autre site. Sinon, on utilisera l'utilisateur principal.

## Régler le formulaire de devis

Le formulaire a besoin de deux adresses e-mail. Elles sont rangées dans un petit fichier qui ne se trouve ni sur Internet ni sur GitHub.

1. Prenez le modèle `serveur/team-out-config.exemple.php` du projet.
2. Renommez-le **team-out-config.php** et vérifiez les adresses :
   - **destinataire** : l'adresse qui reçoit les demandes (info@team-out.be) ;
   - **expéditeur** : une adresse en **@team-out.be**, par exemple site@team-out.be. Avec une autre adresse, les e-mails partent en spam ou sont bloqués par OVH.
3. Déposez-le avec l'utilisateur FTP **principal**, **à côté** du dossier team-out (au même niveau que team-out et www), **pas dedans**.
4. **Anti-spam** : dans la zone DNS de team-out.be, l'enregistrement **SPF** doit autoriser votre hébergement à envoyer des e-mails pour team-out.be. Si les e-mails de team-out.be sont chez OVH, OVH le propose en général tout seul (il contient `include:mx.ovh.com`). Si les e-mails sont ailleurs (Gmail, Microsoft…), ajoutez `include:mx.ovh.com` à l'enregistrement existant.

## Donner les accès à GitHub

Sur la page du projet GitHub : **Settings > Secrets and variables > Actions**.

1. **Onglet Variables**, bouton « New repository variable », trois fois :
   - `OVH_HOTE` : l'adresse du serveur FTP notée lors de la préparation du dossier ;
   - `OVH_UTILISATEUR` : le nom de l'utilisateur FTP ;
   - `OVH_DOSSIER` : `/` si l'utilisateur est réservé au site, sinon `/team-out`.
2. **Onglet Secrets**, bouton « New repository secret » :
   - `OVH_MOT_DE_PASSE` : le mot de passe de cet utilisateur FTP.
3. **Onglet Actions** du projet : choisissez « Site », puis « Run workflow ». En deux ou trois minutes, le site est vérifié puis envoyé chez OVH. Une coche verte = réussi.

## Tester sur https://nouveau.team-out.be

Cette adresse n'est jamais montrée par Google (elle est marquée « ne pas indexer »). Vérifiez :

- les trois langues (FR, NL, EN) et le passage de l'une à l'autre ;
- la carte des lieux ;
- **le formulaire** : envoyez une vraie demande. Elle doit arriver sur info@team-out.be, avec la langue dans le sujet, et « Répondre » doit écrire à l'adresse indiquée dans la demande ;
- la page Mentions légales et vie privée (lien en bas de page) ;
- une adresse qui n'existe pas (par exemple nouveau.team-out.be/xyz) : une page « introuvable » s'affiche.

## La bascule

À faire de préférence en soirée ou le week-end : pendant une heure environ, le temps que la connexion sécurisée s'installe, certains visiteurs peuvent voir un message d'erreur.

1. **Sur l'ancien hébergement** (celui du WordPress), onglet Multisite : retirez **team-out.be** et **www.team-out.be**.
2. **Sur votre hébergement**, onglet Multisite : ajoutez **team-out.be** et **www.team-out.be**, dossier **team-out**, **SSL coché**.
3. **Zone DNS de team-out.be** : les entrées de team-out.be et www doivent pointer vers votre hébergement (OVH propose en général de le faire automatiquement).
4. Attendez que le **certificat SSL** soit indiqué comme actif (quelques minutes à quelques heures).
5. Vérifiez :
   - https://team-out.be mène à la page française ;
   - http://www.team-out.be mène à https://team-out.be ;
   - une ancienne adresse, par exemple https://team-out.be/fr/localisations/, mène à la section des lieux ;
   - le formulaire, une dernière fois.

**En cas de gros problème :** remettez team-out.be sur l'ancien hébergement (points 1 à 3 ci-dessus, en sens inverse). L'ancien site est toujours là.

## Après la bascule

- Gardez l'ancien hébergement **un mois**, au cas où, puis résiliez-le. **Ne résiliez pas le nom de domaine** team-out.be.
- L'adresse nouveau.team-out.be peut rester (elle n'est pas indexée) ou être retirée du Multisite.
- **Statistiques de visite** : dans l'espace client OVH, hébergement > Statistiques et logs (outil OVHcloud Web Statistics, inclus et sans cookies). Rien à installer sur le site. Le nombre de demandes de devis, lui, se compte dans la boîte info@team-out.be.
- Désormais, toute modification validée sur GitHub est vérifiée puis mise en ligne automatiquement. Si une vérification échoue, rien n'est mis en ligne et le site reste tel quel.
