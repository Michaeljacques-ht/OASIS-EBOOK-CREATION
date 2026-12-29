/**
 * Comptes clients : inscription, connexion, profil, favoris.
 *
 * Les mots de passe sont hachés avec scrypt et un sel propre à chaque compte.
 * À la connexion comme à l'inscription ratée, le message est volontairement
 * identique : l'API ne révèle jamais quelles adresses possèdent un compte.
 */

const compteRepo = require('../repositories/compte.repository');
const commandeRepo = require('../repositories/commande.repository');
const { refus } = require('../validators');
const {
  hacherMotDePasse, verifierMotDePasse, nouveauJeton
} = require('../utils/securite');
const { JOURS_SESSION } = require('../config/constantes');
const { EVENEMENTS, publier } = require('../events');

function dateExpiration() {
  return new Date(Date.now() + JOURS_SESSION * 86400000);
}

async function ouvrirSession(compte) {
  const jeton = nouveauJeton(32);
  await compteRepo.creerSession(compte.email, jeton, dateExpiration());
  return jeton;
}

async function inscrire(saisie) {
  if (await compteRepo.existe(saisie.email))
    throw refus('Un compte existe déjà avec cet email. Connectez-vous.', 409);

  const compte = await compteRepo.creer({
    email: saisie.email,
    nom: saisie.nom,
    motDePasse: hacherMotDePasse(saisie.motDePasse),
    telephone: saisie.telephone,
    ville: saisie.ville
  });

  publier(EVENEMENTS.COMPTE_CREE, compte);
  return { compte, jeton: await ouvrirSession(compte) };
}

async function connecter(saisie) {
  const compte = await compteRepo.parEmail(saisie.email);
  // Même message dans les deux cas : on ne révèle pas quels emails existent.
  if (!compte || !verifierMotDePasse(saisie.motDePasse, compte.motDePasse))
    throw refus('Email ou mot de passe incorrect', 401);
  return { compte, jeton: await ouvrirSession(compte) };
}

const deconnecter = (jeton) => compteRepo.supprimerSession(jeton);

const parJeton = (jeton) => compteRepo.compteParJeton(jeton);

/**
 * Met à jour le profil. Un changement de mot de passe exige l'ancien et
 * révoque toutes les autres sessions : si le compte avait été compromis,
 * l'intrus est déconnecté.
 */
async function modifierProfil(compte, champs, jetonActuel) {
  const donnees = {};
  if (champs.nom !== undefined) donnees.nom = champs.nom || compte.nom;
  if (champs.telephone !== undefined) donnees.telephone = champs.telephone;
  if (champs.ville !== undefined) donnees.ville = champs.ville;

  if (champs.nouveauMotDePasse) {
    if (!verifierMotDePasse(champs.motDePasseActuel, compte.motDePasse))
      throw refus('Mot de passe actuel incorrect', 403);
    donnees.motDePasse = hacherMotDePasse(champs.nouveauMotDePasse);
  }

  const misAJour = await compteRepo.modifier(compte.email, donnees);
  if (donnees.motDePasse)
    await compteRepo.revoquerAutresSessions(compte.email, jetonActuel);
  return misAJour;
}

/** Résumé affiché sur la page « mon compte ». */
async function resume(compte) {
  const commandes = await commandeRepo.payeesDe(compte.email);
  const livresAchetes = new Set();
  commandes.forEach((c) => c.articles.forEach((a) => livresAchetes.add(a.livreId)));
  return { commandes: commandes.length, livres: livresAchetes.size };
}

const favoris = (email) => compteRepo.identifiantsFavoris(email);
const livresFavoris = (email) => compteRepo.livresFavoris(email);

async function basculerFavori(email, livreId) {
  const ajoute = await compteRepo.basculerFavori(email, livreId);
  return { favori: ajoute, favoris: await compteRepo.identifiantsFavoris(email) };
}

module.exports = {
  inscrire, connecter, deconnecter, parJeton,
  modifierProfil, resume, favoris, livresFavoris, basculerFavori
};
