/**
 * Authentification.
 *
 * Deux mécanismes distincts :
 *  — l'éditeur (admin) ouvre une session en mémoire du processus, perdue au
 *    redémarrage : c'est voulu, il se reconnecte ;
 *  — le client reçoit un jeton stocké en base, qui survit au redémarrage.
 */

const env = require('../config/env');
const compteService = require('../services/compte.service');
const { jetonDeLaRequete } = require('../utils/http');
const { nouveauJeton } = require('../utils/securite');
const { refus } = require('../validators');

/* ---------- Éditeur (admin) ---------- */

const jetonsAdmin = new Set();

function connexionAdmin(motDePasse) {
  if (motDePasse !== env.ADMIN_MDP) throw refus('Mot de passe incorrect', 401);
  const jeton = nouveauJeton(24);
  jetonsAdmin.add(jeton);
  return jeton;
}

const deconnexionAdmin = (jeton) => { jetonsAdmin.delete(jeton); };

const estAdmin = (req) => jetonsAdmin.has(jetonDeLaRequete(req));

function exigerAdmin(req) {
  if (!estAdmin(req)) throw refus('Connexion admin requise', 401);
}

/* ---------- Client ---------- */

/** Compte connecté, ou null. */
const compteConnecte = (req) => compteService.parJeton(jetonDeLaRequete(req));

/** Compte connecté, ou erreur 401 avec le message attendu par les pages. */
async function exigerCompte(req, message = 'Session expirée, reconnectez-vous') {
  const compte = await compteConnecte(req);
  if (!compte) throw refus(message, 401);
  return compte;
}

module.exports = {
  connexionAdmin, deconnexionAdmin, estAdmin, exigerAdmin,
  compteConnecte, exigerCompte
};
