/**
 * Fiches publiques des auteurs.
 * Couche controller : lit la requête, appelle un service, répond. Pas de SQL.
 */

const auteurService = require('../services/auteur.service');
const vues = require('../models/vues');
const { envoyerJSON } = require('../utils/http');

/** GET /api/auteurs — annuaire : chaque auteur avec ses titres et sa fiche */
async function annuaire(req, res) {
  const auteurs = await auteurService.annuaire();
  envoyerJSON(res, 200, auteurs.map((a) => ({
    nom: a.nom,
    livres: a.livres.map(vues.livreResume),
    profil: vues.profilAuteur(a.profil)
  })));
}

/** GET /api/auteurs/:nom — fiche d'un auteur */
async function fiche(req, res, { segments }) {
  const nom = decodeURIComponent(segments[2]);
  const a = await auteurService.fiche(nom);
  envoyerJSON(res, 200, {
    nom: a.nom,
    profil: vues.profilAuteur(a.profil),
    livres: a.livres.map(vues.livreResumeDetaille)
  });
}

module.exports = { annuaire, fiche };
