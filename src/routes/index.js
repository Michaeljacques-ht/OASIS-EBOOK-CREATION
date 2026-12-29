/**
 * Table de routage de l'API.
 *
 * Une seule table déclarative remplace la cascade de `if` de l'ancienne
 * version : on voit d'un coup d'œil toute la surface de l'API, et les routes
 * les plus spécifiques sont déclarées avant les plus générales.
 *
 * Chaîne imposée : route → controller → service → repository → base.
 */

const catalogue = require('../controllers/catalogue.controller');
const commande = require('../controllers/commande.controller');
const paiement = require('../controllers/paiement.controller');
const compte = require('../controllers/compte.controller');
const auteur = require('../controllers/auteur.controller');
const soumission = require('../controllers/soumission.controller');
const fichier = require('../controllers/fichier.controller');
const admin = require('../controllers/admin.controller');

const { pulsation } = require('../config/base');
const { envoyerJSON } = require('../utils/http');

/**
 * Chaque route : [méthode, gabarit, traitement].
 * Le gabarit est découpé en segments ; « : » marque un paramètre.
 */
const ROUTES = [
  // Santé du service — interrogée par la supervision du VPS.
  ['GET', '/api/sante', async (req, res) => {
    await pulsation();
    envoyerJSON(res, 200, { ok: true, base: 'postgresql' });
  }],

  // Catalogue public
  ['GET', '/api/livres', catalogue.lister],
  ['GET', '/api/livres/:id', catalogue.fiche],
  ['GET', '/api/categories', catalogue.categories],
  ['GET', '/api/config', catalogue.configuration],

  // Paiement — avant /api/commandes, les deux partageant un préfixe proche
  ['GET', '/api/paiement/config', paiement.configuration],
  ['POST', '/api/paiement/initier', paiement.initier],
  ['GET', '/api/paiement/verifier', paiement.verifier],

  // Commandes et suivi
  ['POST', '/api/commandes', commande.creer],
  ['GET', '/api/commandes', commande.bibliotheque],
  ['GET', '/api/suivi', commande.suivre],

  // Comptes clients
  ['POST', '/api/compte/inscription', compte.inscrire],
  ['POST', '/api/compte/connexion', compte.connecter],
  ['POST', '/api/compte/deconnexion', compte.deconnecter],
  ['GET', '/api/compte/moi', compte.moi],
  ['PUT', '/api/compte/moi', compte.modifier],
  ['POST', '/api/compte/favoris', compte.basculerFavori],
  ['GET', '/api/compte/favoris', compte.favoris],
  ['GET', '/api/compte/auteur', compte.espaceAuteur],
  ['PUT', '/api/compte/auteur', compte.enregistrerFiche],

  // Auteurs (public)
  ['GET', '/api/auteurs', auteur.annuaire],
  ['GET', '/api/auteurs/:nom', auteur.fiche],
  ['GET', '/api/auteurs-photo/:fichier', fichier.photoAuteur],

  // Soumissions
  ['POST', '/api/manuscrits', soumission.soumettreManuscrit],
  ['POST', '/api/messages', soumission.envoyerMessage],
  ['POST', '/api/newsletter', soumission.inscrireInfolettre],

  // Fichiers
  ['GET', '/api/couvertures/:id', fichier.couverture],
  ['GET', '/api/telecharger/:id', fichier.telecharger],
  ['GET', '/api/manuscrits/:id/fichier', fichier.fichierManuscrit],

  // Espace éditeur 🔒
  ['POST', '/api/admin/connexion', admin.connexion],
  ['POST', '/api/admin/deconnexion', admin.deconnexion],
  ['POST', '/api/admin/livres', admin.publierLivre],
  ['PUT', '/api/admin/livres/:id', admin.modifierLivre],
  ['DELETE', '/api/admin/livres/:id', admin.retirerLivre],
  ['GET', '/api/admin/commandes', admin.commandes],
  ['PUT', '/api/admin/commandes/:id/avancer', admin.avancerCommande],
  ['POST', '/api/admin/auteurs/lier', admin.lierAuteur],
  ['GET', '/api/admin/auteurs', admin.auteurs],
  ['GET', '/api/admin/promos', admin.promos],
  ['POST', '/api/admin/promos', admin.enregistrerPromo],
  ['DELETE', '/api/admin/promos/:code', admin.supprimerPromo],
  ['GET', '/api/admin/retrait/verifier', admin.verifierRetrait],
  ['POST', '/api/admin/retrait', admin.retirer],
  ['GET', '/api/admin/retraits', admin.retraits],
  ['GET', '/api/admin/messages', admin.messages],
  ['GET', '/api/admin/manuscrits', admin.manuscrits],
  ['GET', '/api/admin/stats', admin.statistiques]
].map(([methode, gabarit, traitement]) => ({
  methode,
  segments: gabarit.split('/').filter(Boolean),
  traitement
}));

/** La route correspond-elle au chemin demandé ? */
function correspond(route, segments) {
  if (route.segments.length !== segments.length) return false;
  return route.segments.every((attendu, i) =>
    attendu.startsWith(':') ? !!segments[i] : attendu === segments[i]);
}

/** Trouve le traitement d'une requête, ou null si aucune route ne colle. */
function resoudre(methode, segments) {
  const route = ROUTES.find((r) => r.methode === methode && correspond(r, segments));
  return route ? route.traitement : null;
}

module.exports = { ROUTES, resoudre };
