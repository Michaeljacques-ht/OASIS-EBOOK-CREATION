/**
 * Comptes clients : inscription, connexion, profil, favoris, espace auteur.
 * Couche controller : lit la requête, appelle un service, répond. Pas de SQL.
 */

const compteService = require('../services/compte.service');
const auteurService = require('../services/auteur.service');
const validateurs = require('../validators');
const vues = require('../models/vues');
const auth = require('../middleware/authentification');
const { envoyerJSON, lireCorps, jetonDeLaRequete } = require('../utils/http');
const { TAILLE } = require('../config/constantes');

/** POST /api/compte/inscription */
async function inscrire(req, res) {
  const saisie = validateurs.inscription(await lireCorps(req));
  const { compte, jeton } = await compteService.inscrire(saisie);
  envoyerJSON(res, 201, { jeton, compte: vues.compte(compte, []) });
}

/** POST /api/compte/connexion */
async function connecter(req, res) {
  const saisie = validateurs.connexion(await lireCorps(req));
  const { compte, jeton } = await compteService.connecter(saisie);
  const favoris = await compteService.favoris(compte.email);
  envoyerJSON(res, 200, { jeton, compte: vues.compte(compte, favoris) });
}

/** POST /api/compte/deconnexion */
async function deconnecter(req, res) {
  await compteService.deconnecter(jetonDeLaRequete(req));
  envoyerJSON(res, 200, { ok: true });
}

/** GET /api/compte/moi — profil + nombre de commandes et de livres */
async function moi(req, res) {
  const compte = await auth.exigerCompte(req);
  const [favoris, resume] = await Promise.all([
    compteService.favoris(compte.email),
    compteService.resume(compte)
  ]);
  envoyerJSON(res, 200, {
    compte: vues.compte(compte, favoris),
    commandes: resume.commandes,
    livres: resume.livres
  });
}

/** PUT /api/compte/moi — modifier le profil (et le mot de passe) */
async function modifier(req, res) {
  const compte = await auth.exigerCompte(req);
  const champs = validateurs.profil(await lireCorps(req));
  const misAJour = await compteService.modifierProfil(
    compte, champs, jetonDeLaRequete(req));
  const favoris = await compteService.favoris(compte.email);
  envoyerJSON(res, 200, { compte: vues.compte(misAJour, favoris) });
}

/** POST /api/compte/favoris — bascule un livre en favori */
async function basculerFavori(req, res) {
  const compte = await auth.exigerCompte(req, 'Connectez-vous pour gérer vos favoris');
  const corps = await lireCorps(req);
  const id = validateurs.texte(corps.id, 80);
  // On vérifie que le livre existe avant de l'ajouter, pour renvoyer un 404
  // explicite plutôt qu'une violation de clé étrangère.
  await require('../services/livre.service').parId(id);
  envoyerJSON(res, 200, await compteService.basculerFavori(compte.email, id));
}

/** GET /api/compte/favoris — les livres mis en favori */
async function favoris(req, res) {
  const compte = await auth.exigerCompte(req, 'Connectez-vous pour voir vos favoris');
  envoyerJSON(res, 200, await compteService.livresFavoris(compte.email));
}

/** GET /api/compte/auteur — le compte est-il relié à une fiche d'auteur ? */
async function espaceAuteur(req, res) {
  const compte = await auth.exigerCompte(req);
  const espace = await auteurService.espaceDe(compte);
  if (!espace)
    return envoyerJSON(res, 200, {
      auteur: null,
      message: "Votre compte n'est pas encore relié à une fiche d'auteur."
    });
  envoyerJSON(res, 200, {
    auteur: espace.auteur,
    profil: vues.profilAuteur(espace.profil),
    livres: espace.livres
  });
}

/** PUT /api/compte/auteur — l'auteur remplit sa propre fiche */
async function enregistrerFiche(req, res) {
  const compte = await auth.exigerCompte(req);
  const corps = await lireCorps(req, TAILLE.CORPS_FICHIER); // photo comprise
  const champs = validateurs.ficheAuteur(corps);
  const profil = await auteurService.enregistrerFiche(compte, champs, corps.photoBase64);
  envoyerJSON(res, 200, { profil: vues.profilAuteur(profil) });
}

module.exports = {
  inscrire, connecter, deconnecter, moi, modifier,
  basculerFavori, favoris, espaceAuteur, enregistrerFiche
};
