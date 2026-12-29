/**
 * Vues publiques — ce que l'API a le droit de renvoyer.
 *
 * Les entités de la base portent des champs qui ne doivent jamais sortir
 * (l'empreinte du mot de passe en premier lieu). Chaque réponse passe donc
 * par une vue explicite plutôt que par l'objet de la base tel quel.
 */

/** Compte client, sans l'empreinte du mot de passe. */
const compte = (c, favoris = []) => ({
  email: c.email,
  nom: c.nom,
  telephone: c.telephone || '',
  ville: c.ville || '',
  inscrit: c.inscrit instanceof Date ? c.inscrit.toISOString() : c.inscrit,
  favoris
});

/** Commande telle que l'attendent les pages existantes. */
const commande = (c) => ({
  id: c.id,
  date: c.date instanceof Date ? c.date.toISOString() : c.date,
  email: c.email,
  nom: c.nom || '',
  articles: (c.articles || []).map((a) => ({
    id: a.livreId, titre: a.titre, prix: a.prix, quantite: a.quantite
  })),
  sousTotal: c.sousTotal,
  remise: c.remise,
  total: c.total,
  paiement: c.paiement,
  paye: c.paye,
  statut: c.statut,
  suivi: (c.suivi || []).map((e) => ({
    libelle: e.libelle,
    date: e.date instanceof Date ? e.date.toISOString() : e.date
  })),
  ...(c.modePaiement ? { modePaiement: c.modePaiement } : {}),
  ...(c.methodePasserelle ? { methodePasserelle: c.methodePasserelle } : {}),
  ...(c.transactionId ? { transactionId: c.transactionId } : {})
});

/** Suivi public : pas d'informations de paiement, seulement l'avancement. */
const suivi = (c) => ({
  id: c.id,
  date: c.date instanceof Date ? c.date.toISOString() : c.date,
  articles: (c.articles || []).map((a) => ({
    id: a.livreId, titre: a.titre, prix: a.prix, quantite: a.quantite
  })),
  total: c.total,
  paiement: c.paiement,
  statut: c.statut,
  suivi: (c.suivi || []).map((e) => ({
    libelle: e.libelle,
    date: e.date instanceof Date ? e.date.toISOString() : e.date
  }))
});

/** Livre réduit, pour les listes de titres d'un auteur. */
const livreResume = (l) => ({
  id: l.id, titre: l.titre, prix: l.prix, matiere: l.matiere,
  categorie: l.categorie, couleur: l.couleur, couleur2: l.couleur2,
  couvertureUrl: l.couvertureUrl || null
});

/** Même chose, avec la description et la pastille « nouveauté ». */
const livreResumeDetaille = (l) => ({
  ...livreResume(l),
  description: l.description,
  nouveaute: l.nouveaute
});

/** Fiche d'auteur. Renvoie null tant que l'auteur n'a pas rempli sa fiche. */
const profilAuteur = (p) => (p ? {
  titreProfessionnel: p.titreProfessionnel || '',
  biographie: p.biographie || '',
  ville: p.ville || '',
  formation: p.formation || '',
  siteWeb: p.siteWeb || '',
  facebook: p.facebook || '',
  linkedin: p.linkedin || '',
  emailPublic: p.emailPublic || '',
  disponiblePour: p.disponiblePour || [],
  photoUrl: p.photoUrl || null,
  majLe: p.majLe instanceof Date ? p.majLe.toISOString() : p.majLe
} : null);

/** Manuscrit : la forme imbriquée attendue par les pages d'administration. */
const manuscrit = (m) => ({
  id: m.id,
  date: m.date instanceof Date ? m.date.toISOString() : m.date,
  nom: m.nom, email: m.email, titre: m.titre,
  genre: m.genre, resume: m.resume, statut: m.statut,
  profil: {
    telephone: m.telephone,
    villePays: m.villePays,
    profession: m.profession,
    biographie: m.biographie,
    publicationsAnterieures: m.publicationsAnterieures,
    detailsPublications: m.detailsPublications,
    siteOuReseaux: m.siteOuReseaux
  },
  projet: {
    publicCible: m.publicCible,
    nbPages: m.nbPages,
    etatManuscrit: m.etatManuscrit,
    motivation: m.motivation
  },
  ...(m.fichierDocument ? { fichierDocument: m.fichierDocument } : {}),
  ...(m.documentNomOriginal ? { documentNomOriginal: m.documentNomOriginal } : {}),
  ...(m.fichierCouverture ? { fichierCouverture: m.fichierCouverture } : {})
});

module.exports = {
  compte, commande, suivi,
  livreResume, livreResumeDetaille, profilAuteur, manuscrit
};
