/**
 * Catalogue public : livres, catégories, configuration d'affichage.
 * Couche controller : lit la requête, appelle un service, répond. Pas de SQL.
 */

const livreService = require('../services/livre.service');
const catalogueRepo = require('../repositories/catalogue.repository');
const paiementService = require('../services/paiement.service');
const { envoyerJSON } = require('../utils/http');
const { DEVISE } = require('../config/constantes');

/** GET /api/livres?boutique=&categorie=&niveau=&matiere=&nouveaute=&q=&tri= */
async function lister(req, res, { url }) {
  const p = url.searchParams;
  const livres = await livreService.rechercher({
    boutique: p.get('boutique'),
    categorie: p.get('categorie'),
    niveau: p.get('niveau'),
    matiere: p.get('matiere'),
    nouveaute: p.get('nouveaute') === '1',
    q: p.get('q'),
    tri: p.get('tri')
  });
  envoyerJSON(res, 200, livres);
}

/** GET /api/livres/:id */
async function fiche(req, res, { segments }) {
  envoyerJSON(res, 200, await livreService.parId(segments[2]));
}

/** GET /api/categories */
async function categories(req, res) {
  envoyerJSON(res, 200, await catalogueRepo.categories());
}

/** GET /api/config — devise et montant minimum (public) */
async function configuration(req, res) {
  envoyerJSON(res, 200, {
    devise: DEVISE,
    montantMin: paiementService.PLOP.montantMinHTG,
    passerelleActive: paiementService.active()
  });
}

module.exports = { lister, fiche, categories, configuration };
