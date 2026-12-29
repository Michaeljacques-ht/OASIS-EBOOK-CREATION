/**
 * Espace éditeur : catalogue, commandes, auteurs, promos, retraits, statistiques.
 * Toutes les routes de ce contrôleur exigent une session éditeur. 🔒
 */

const livreService = require('../services/livre.service');
const commandeService = require('../services/commande.service');
const auteurService = require('../services/auteur.service');
const soumissionService = require('../services/soumission.service');
const statistiqueService = require('../services/statistique.service');
const paiementService = require('../services/paiement.service');
const validateurs = require('../validators');
const vues = require('../models/vues');
const auth = require('../middleware/authentification');
const { envoyerJSON, lireCorps, jetonDeLaRequete } = require('../utils/http');
const { TAILLE } = require('../config/constantes');

/* ---------- Session ---------- */

async function connexion(req, res) {
  const corps = await lireCorps(req);
  const jeton = auth.connexionAdmin(corps.motDePasse);
  envoyerJSON(res, 200, { jeton });
}

async function deconnexion(req, res) {
  auth.deconnexionAdmin(jetonDeLaRequete(req));
  envoyerJSON(res, 200, { ok: true });
}

/* ---------- Catalogue ---------- */

/** POST /api/admin/livres — publier un livre sur les deux plateformes */
async function publierLivre(req, res) {
  auth.exigerAdmin(req);
  const corps = await lireCorps(req, TAILLE.CORPS_FICHIER);
  const champs = validateurs.livre(corps, paiementService.PLOP.montantMinHTG);
  const livre = await livreService.publier(champs, {
    couvertureBase64: corps.couvertureBase64,
    documentBase64: corps.documentBase64,
    documentNom: corps.documentNom
  });
  envoyerJSON(res, 201, livre);
}

/** PUT /api/admin/livres/:id */
async function modifierLivre(req, res, { segments }) {
  auth.exigerAdmin(req);
  const corps = await lireCorps(req, TAILLE.CORPS_FICHIER);
  const champs = validateurs.livreModifie(corps);
  const livre = await livreService.modifier(segments[3], champs, {
    couvertureBase64: corps.couvertureBase64,
    documentBase64: corps.documentBase64,
    documentNom: corps.documentNom
  });
  envoyerJSON(res, 200, livre);
}

/** DELETE /api/admin/livres/:id */
async function retirerLivre(req, res, { segments }) {
  auth.exigerAdmin(req);
  const livre = await livreService.retirer(segments[3]);
  envoyerJSON(res, 200, { ok: true, retire: livre.titre });
}

/* ---------- Commandes ---------- */

async function commandes(req, res) {
  auth.exigerAdmin(req);
  const liste = await commandeService.dernieres(50);
  envoyerJSON(res, 200, liste.map(vues.commande));
}

/** PUT /api/admin/commandes/:id/avancer — valider la prochaine étape */
async function avancerCommande(req, res, { segments }) {
  auth.exigerAdmin(req);
  const commande = await commandeService.avancer(segments[3]);
  envoyerJSON(res, 200, vues.commande(commande));
}

/* ---------- Auteurs ---------- */

async function auteurs(req, res) {
  auth.exigerAdmin(req);
  envoyerJSON(res, 200, await auteurService.liaisons());
}

/** POST /api/admin/auteurs/lier { email, auteur } */
async function lierAuteur(req, res) {
  auth.exigerAdmin(req);
  const corps = await lireCorps(req);
  const email = validateurs.texte(corps.email, 160).toLowerCase();
  const auteur = validateurs.texte(corps.auteur, 160);
  envoyerJSON(res, 200, await auteurService.lierCompte(email, auteur));
}

/* ---------- Codes promo ---------- */

async function promos(req, res) {
  auth.exigerAdmin(req);
  envoyerJSON(res, 200, await soumissionService.promos());
}

async function enregistrerPromo(req, res) {
  auth.exigerAdmin(req);
  const saisie = validateurs.promo(await lireCorps(req));
  envoyerJSON(res, 200, await soumissionService.enregistrerPromo(saisie));
}

async function supprimerPromo(req, res, { segments }) {
  auth.exigerAdmin(req);
  const code = decodeURIComponent(segments[3]).toUpperCase();
  envoyerJSON(res, 200, await soumissionService.supprimerPromo(code));
}

/* ---------- Retraits marchands ---------- */

async function retirer(req, res) {
  auth.exigerAdmin(req);
  const corps = await lireCorps(req);
  const { ok, journal } = await paiementService.retirer(corps);
  envoyerJSON(res, ok ? 200 : 400, journal);
}

async function verifierRetrait(req, res, { url }) {
  auth.exigerAdmin(req);
  const reference = String(url.searchParams.get('reference') || '').trim();
  if (!reference) throw validateurs.refus('Référence requise');
  const { ok, infos } = await paiementService.verifierRetrait(reference);
  envoyerJSON(res, ok ? 200 : 400, infos);
}

async function retraits(req, res) {
  auth.exigerAdmin(req);
  envoyerJSON(res, 200, await paiementService.historiqueRetraits(30));
}

/* ---------- Boîte de réception et manuscrits ---------- */

async function messages(req, res) {
  auth.exigerAdmin(req);
  envoyerJSON(res, 200, await soumissionService.messages(50));
}

async function manuscrits(req, res) {
  auth.exigerAdmin(req);
  const liste = await soumissionService.manuscrits(50);
  envoyerJSON(res, 200, liste.map(vues.manuscrit));
}

/* ---------- Tableau de bord ---------- */

async function statistiques(req, res) {
  auth.exigerAdmin(req);
  envoyerJSON(res, 200, await statistiqueService.tableauDeBord());
}

module.exports = {
  connexion, deconnexion,
  publierLivre, modifierLivre, retirerLivre,
  commandes, avancerCommande,
  auteurs, lierAuteur,
  promos, enregistrerPromo, supprimerPromo,
  retirer, verifierRetrait, retraits,
  messages, manuscrits, statistiques
};
