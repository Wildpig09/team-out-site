// « apercu » est vrai quand le site est fabriqué pour l'aperçu GitHub Pages (sous-dossier) :
// on demande alors aux moteurs de recherche de ne pas l'indexer, pour ne pas faire doublon avec team-out.be.
export default {
  apercu: Boolean(process.env.CHEMIN_BASE && process.env.CHEMIN_BASE !== '/')
};
