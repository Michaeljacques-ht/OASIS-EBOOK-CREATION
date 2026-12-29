/**
 * Paiements par la passerelle PLOP PLOP.
 * Couche controller : lit la requête, appelle un service, répond. Pas de SQL.
 */

const paiementService = require('../services/paiement.service');
const validateurs = require('../validators');
const vues = require('../models/vues');
const { envoyerJSON, lireCorps } = require('../utils/http');

/** GET /api/paiement/config — la passerelle est-elle active ? (public) */
async function configuration(req, res) {
  envoyerJSON(res, 200, paiementService.configurationPublique());
}

/** POST /api/paiement/initier — commande + transaction chez la passerelle */
async function initier(req, res) {
  const saisie = validateurs.commande(await lireCorps(req));
  envoyerJSON(res, 201, await paiementService.initier(saisie));
}

/** GET /api/paiement/verifier?ref= — interroger la passerelle */
async function verifier(req, res, { url }) {
  const ref = String(url.searchParams.get('ref') || '').trim().toUpperCase();
  const resultat = await paiementService.verifier(ref);
  envoyerJSON(res, 200, resultat.commande
    ? { ...resultat, commande: vues.commande(resultat.commande) }
    : resultat);
}

module.exports = { configuration, initier, verifier };
