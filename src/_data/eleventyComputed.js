// Raccourci disponible dans toutes les pages : t = les textes de la langue de la page.
export default {
  t: (data) => (data.langue ? data.textes[data.langue] : undefined)
};
