/**
 * Soumissions : manuscrits, messages de contact, infolettre.
 * Couche controller : lit la requête, appelle un service, répond. Pas de SQL.
 */

const soumissionService = require('../services/soumission.service');
const validateurs = require('../validators');
const vues = require('../models/vues');
const { envoyerJSON, lireCorps } = require('../utils/http');
const { TAILLE } = require('../config/constantes');

/** POST /api/manuscrits — soumission d'auteur, avec document et couverture */
async function soumettreManuscrit(req, res) {
  const corps = await lireCorps(req, TAILLE.CORPS_FICHIER);
  const champs = validateurs.manuscrit(corps);
  const manuscrit = await soumissionService.recevoirManuscrit(champs, {
    documentBase64: corps.documentBase64,
    documentNom: corps.documentNom,
    couvertureBase64: corps.couvertureBase64
  });
  envoyerJSON(res, 201, vues.manuscrit(manuscrit));
}

/** POST /api/messages — formulaire de contact */
async function envoyerMessage(req, res) {
  const champs = validateurs.message(await lireCorps(req));
  const message = await soumissionService.recevoirMessage(champs);
  envoyerJSON(res, 201, { id: message.id });
}

/** POST /api/newsletter */
async function inscrireInfolettre(req, res) {
  const { email } = validateurs.infolettre(await lireCorps(req));
  await soumissionService.inscrireInfolettre(email);
  envoyerJSON(res, 200, { ok: true });
}

module.exports = { soumettreManuscrit, envoyerMessage, inscrireInfolettre };
