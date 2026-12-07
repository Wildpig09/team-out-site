<?php
/*
 * Réglages du formulaire de devis (modèle).
 *
 * Chez OVH : copier ce fichier sous le nom team-out-config.php UN DOSSIER AU-DESSUS du dossier du site
 * (à côté de www/, pas dedans), puis adapter les adresses. Ce fichier n'est jamais publié sur Internet
 * ni envoyé sur GitHub.
 */
return [
    // Adresse qui reçoit les demandes de devis.
    'destinataire' => 'info@team-out.be',
    // Adresse d'expédition : doit appartenir au domaine team-out.be, sinon les e-mails risquent de finir en spam.
    'expediteur' => 'site@team-out.be',
    // Nombre maximum de demandes par heure depuis une même adresse IP.
    'limite_par_heure' => 5,
    // Délai minimum (en secondes) entre l'ouverture de la page et l'envoi : en dessous, c'est un robot.
    'delai_minimum' => 3,
];
