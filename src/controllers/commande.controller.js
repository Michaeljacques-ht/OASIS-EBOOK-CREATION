/**
 * Commandes et suivi.
 * Couche controller : lit la requête, appelle un service, répond. Pas de SQL.
 */

const commandeService = require('../services/commande.service');
const paiementService = require('../services/paiement.service');
const validateurs = require('../validators');
const vues = require('../models/vues');
const { envoyerJSON, lireCorps } = require('../utils/http');

/**
 * POST /api/commandes — paiement simulé.
 * Mode démonstration, utilisé quand la passerelle n'est pas configurée.
 */
async function creer(req, res) {
  const saisie = validateurs.commande(await lireCorps(req));
  const commande = await paiementService.simuler(saisie);
  envoyerJSON(res, 201, vues.commande(commande));
}

/** GET /api/commandes?email= — bibliothèque du client */
async function bibliotheque(req, res, { url }) {
  const email = String(url.searchParams.get('email') || '').trim().toLowerCase();
  if (!email) throw validateurs.refus('Email requis');
  const commandes = await commandeService.bibliothequeDe(email);
  envoyerJSON(res, 200, commandes.map(vues.commande));
}

/** GET /api/suivi?ref=CMD-XXXX&email= — suivi public d'une commande */
async function suivre(req, res, { url }) {
  const ref = String(url.searchParams.get('ref') || '').trim().toUpperCase();
  const email = String(url.searchParams.get('email') || '').trim().toLowerCase();
  if (!ref || !email) throw validateurs.refus('Référence et email requis');

  const commande = await commandeService.parIdEtEmail(ref, email);
  if (!commande)
    throw validateurs.refus(
      'Aucune commande ne correspond à cette référence et cet email', 404);
  envoyerJSON(res, 200, vues.suivi(commande));
}

module.exports = { creer, bibliotheque, suivre };
