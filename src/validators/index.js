/**
 * Validation des entrées.
 *
 * Tout ce qui vient du client passe par ici avant d'atteindre un service.
 * Chaque validateur renvoie soit les valeurs nettoyées, soit une erreur
 * portant un code HTTP — jamais une donnée à demi contrôlée.
 */

const { emailValide } = require('../utils/securite');

/** Erreur de saisie : le message est destiné à être lu par le client. */
function refus(message, code = 400) {
  return Object.assign(new Error(message), { code, saisie: true });
}

const texte = (v, max) => String(v === undefined || v === null ? '' : v).trim().slice(0, max);

/** Liste de chaînes, acceptée aussi bien en tableau qu'en « a, b, c ». */
function liste(v, maxElements, maxLongueur) {
  if (Array.isArray(v)) return v.slice(0, maxElements).map((x) => texte(x, maxLongueur));
  return texte(v, maxElements * maxLongueur)
    .split(',').map((s) => s.trim()).filter(Boolean)
    .slice(0, maxElements);
}

/* ---------- Comptes ---------- */

function inscription(c) {
  const nom = texte(c.nom, 120);
  const email = texte(c.email, 160).toLowerCase();
  const motDePasse = String(c.motDePasse || '');
  if (!nom) throw refus('Votre nom est requis');
  if (!emailValide(email)) throw refus('Adresse email invalide');
  if (motDePasse.length < 8)
    throw refus('Le mot de passe doit contenir au moins 8 caractères');
  return {
    nom, email, motDePasse,
    telephone: texte(c.telephone, 40),
    ville: texte(c.ville, 80)
  };
}

function connexion(c) {
  return {
    email: texte(c.email, 160).toLowerCase(),
    motDePasse: String(c.motDePasse || '')
  };
}

function profil(c) {
  const champs = {};
  if (c.nom !== undefined) champs.nom = texte(c.nom, 120);
  if (c.telephone !== undefined) champs.telephone = texte(c.telephone, 40);
  if (c.ville !== undefined) champs.ville = texte(c.ville, 80);
  if (c.nouveauMotDePasse) {
    if (String(c.nouveauMotDePasse).length < 8)
      throw refus('Le nouveau mot de passe doit contenir au moins 8 caractères');
    champs.nouveauMotDePasse = String(c.nouveauMotDePasse);
    champs.motDePasseActuel = String(c.motDePasseActuel || '');
  }
  return champs;
}

/* ---------- Fiche d'auteur ---------- */

function ficheAuteur(c) {
  const champs = {};
  if (c.titreProfessionnel !== undefined) champs.titreProfessionnel = texte(c.titreProfessionnel, 120);
  if (c.biographie !== undefined) champs.biographie = texte(c.biographie, 2500);
  if (c.ville !== undefined) champs.ville = texte(c.ville, 80);
  if (c.formation !== undefined) champs.formation = texte(c.formation, 300);
  if (c.siteWeb !== undefined) champs.siteWeb = texte(c.siteWeb, 200);
  if (c.facebook !== undefined) champs.facebook = texte(c.facebook, 200);
  if (c.linkedin !== undefined) champs.linkedin = texte(c.linkedin, 200);
  if (c.emailPublic !== undefined) champs.emailPublic = texte(c.emailPublic, 120);
  if (c.disponiblePour !== undefined) champs.disponiblePour = liste(c.disponiblePour, 6, 60);
  return champs;
}

/* ---------- Commandes ---------- */

function commande(c) {
  const email = texte(c.email, 160).toLowerCase();
  if (!emailValide(email)) throw refus('Adresse email invalide');
  if (!Array.isArray(c.articles) || c.articles.length === 0)
    throw refus('Email et articles requis');
  const articles = c.articles.map((a) => ({
    id: texte(a.id, 80),
    quantite: Math.min(99, Math.max(1, parseInt(a.quantite, 10) || 1))
  }));
  if (articles.some((a) => !a.id)) throw refus('Article sans identifiant');
  return {
    email, articles,
    nom: texte(c.nom, 120),
    paiement: texte(c.paiement, 40) || 'MonCash',
    codePromo: texte(c.codePromo, 40).toUpperCase(),
    methode: texte(c.methode, 40)
  };
}

/* ---------- Livres ---------- */

function livre(c, montantMin) {
  const titre = texte(c.titre, 200);
  const auteur = texte(c.auteur, 160);
  const prix = Math.round(parseFloat(c.prix));
  if (!titre || !auteur || !(prix >= montantMin))
    throw refus(`Titre, auteur et prix (minimum ${montantMin} HTG) sont requis`);
  return {
    titre, auteur, prix,
    categorie: texte(c.categorie, 60) || 'Secondaire',
    niveau: texte(c.niveau, 60) || 'Secondaire',
    matiere: texte(c.matiere, 60) || 'Général',
    pages: parseInt(c.pages, 10) || 200,
    taille: texte(c.taille, 30),
    langue: texte(c.langue, 40) || 'Français',
    format: texte(c.format, 40) || 'PDF',
    isbn: texte(c.isbn, 40),
    couleur: texte(c.couleur, 20) || '#0B1B3A',
    couleur2: texte(c.couleur2, 20) || '#F5B32E',
    nouveaute: c.nouveaute !== false,
    description: texte(c.description, 4000),
    motsCles: liste(c.motsCles, 20, 40),
    extrait: texte(c.extrait, 8000)
  };
}

/** Modification : seuls les champs réellement envoyés sont repris. */
function livreModifie(c) {
  const champs = {};
  const simples = {
    titre: 200, auteur: 160, categorie: 60, niveau: 60, matiere: 60,
    taille: 30, langue: 40, format: 40, isbn: 40, couleur: 20, couleur2: 20,
    description: 4000, extrait: 8000
  };
  for (const [champ, max] of Object.entries(simples))
    if (c[champ] !== undefined) champs[champ] = texte(c[champ], max);
  if (c.pages !== undefined) champs.pages = parseInt(c.pages, 10) || 200;
  if (c.prix !== undefined) champs.prix = Math.round(parseFloat(c.prix));
  if (c.nouveaute !== undefined) champs.nouveaute = !!c.nouveaute;
  if (c.motsCles !== undefined) champs.motsCles = liste(c.motsCles, 20, 40);
  return champs;
}

/* ---------- Manuscrits, messages, infolettre ---------- */

function manuscrit(c) {
  const nom = texte(c.nom, 160);
  const email = texte(c.email, 160).toLowerCase();
  const titre = texte(c.titre, 200);
  if (!nom || !email || !titre) throw refus('Nom, email et titre requis');
  return {
    nom, email, titre,
    genre: texte(c.genre, 80),
    resume: texte(c.resume, 4000),
    telephone: texte(c.telephone, 40),
    villePays: texte(c.villePays, 120),
    profession: texte(c.profession, 160),
    biographie: texte(c.biographie, 2500),
    publicationsAnterieures: texte(c.publicationsAnterieures, 80) || 'Aucune',
    detailsPublications: texte(c.detailsPublications, 2000),
    siteOuReseaux: texte(c.siteOuReseaux, 200),
    publicCible: texte(c.publicCible, 200),
    nbPages: texte(c.nbPages, 20),
    etatManuscrit: texte(c.etatManuscrit, 60) || 'Terminé',
    motivation: texte(c.motivation, 2500)
  };
}

function message(c) {
  const nom = texte(c.nom, 160);
  const email = texte(c.email, 160).toLowerCase();
  const corps = texte(c.message, 4000);
  if (!nom || !emailValide(email) || !corps)
    throw refus('Nom, email valide et message sont requis');
  return {
    nom, email, message: corps,
    telephone: texte(c.telephone, 40),
    sujet: texte(c.sujet, 120) || 'Autre'
  };
}

function infolettre(c) {
  const email = texte(c.email, 160).toLowerCase();
  if (!emailValide(email)) throw refus('Email requis');
  return { email };
}

/* ---------- Codes promo ---------- */

function promo(c) {
  const code = texte(c.code, 40).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const pourcentage = parseInt(c.pourcentage, 10);
  if (code.length < 3)
    throw refus('Le code doit faire au moins 3 caractères (lettres et chiffres)');
  if (!(pourcentage >= 1 && pourcentage <= 90))
    throw refus('La remise doit être comprise entre 1 et 90 %');
  return { code, pourcentage };
}

module.exports = {
  refus, texte, liste,
  inscription, connexion, profil, ficheAuteur,
  commande, livre, livreModifie,
  manuscrit, message, infolettre, promo
};
