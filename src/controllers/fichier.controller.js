/**
 * Diffusion des fichiers : couvertures, portraits, documents achetés.
 *
 * Ces fichiers vivent dans data/fichiers/, hors de public/ : ils ne sont
 * jamais servis en statique et passent tous par un contrôle ici.
 */

const livreService = require('../services/livre.service');
const commandeService = require('../services/commande.service');
const soumissionService = require('../services/soumission.service');
const auth = require('../middleware/authentification');
const fichiers = require('../utils/fichiers');
const { envoyerJSON } = require('../utils/http');
const { DOSSIERS } = require('../config/constantes');
const { refus } = require('../validators');
const path = require('path');

/** GET /api/couvertures/:id — image de couverture (publique) */
async function couverture(req, res, { segments }) {
  const livre = await livreService.parId(segments[2]);
  if (!livre.couvertureFichier) throw refus('Couverture introuvable', 404);
  if (!fichiers.diffuser(res, DOSSIERS.COUVERTURES, livre.couvertureFichier))
    envoyerJSON(res, 404, { erreur: 'Fichier introuvable' });
}

/** GET /api/auteurs-photo/:fichier — portrait d'auteur (public) */
async function photoAuteur(req, res, { segments }) {
  const nom = path.basename(decodeURIComponent(segments[2]));
  if (!fichiers.diffuser(res, DOSSIERS.AUTEURS, nom))
    envoyerJSON(res, 404, { erreur: 'Fichier introuvable' });
}

/**
 * GET /api/telecharger/:id — document complet, réservé aux acheteurs.
 *
 * Deux chemins d'accès, le temps que les pages basculent :
 *  1. le jeton de session du client connecté — le chemin sûr ;
 *  2. à défaut, le paramètre ?email=, conservé pour ne pas casser les pages
 *     existantes.
 *
 * ⚠️ Le second chemin ne prouve rien : qui connaît l'adresse d'un acheteur
 *    peut télécharger son livre. Il est à retirer dès que la bibliothèque
 *    cliente enverra son jeton (voir la note de sécurité du README).
 */
async function telecharger(req, res, { segments, url }) {
  const livre = await livreService.parId(segments[2]);
  if (!livre.documentFichier)
    throw refus('Document indisponible pour ce livre', 404);

  const compte = await auth.compteConnecte(req);
  const email = compte
    ? compte.email
    : String(url.searchParams.get('email') || '').trim().toLowerCase();

  if (!email || !(await commandeService.aAchete(email, livre.id)))
    throw refus('Achat requis : ce document est réservé aux acheteurs', 403);

  const nomPropre = livre.titre.replace(/[^\w\sàâäéèêëîïôöùûüç-]/gi, '') +
    path.extname(livre.documentFichier);
  if (!fichiers.diffuser(res, DOSSIERS.DOCUMENTS, livre.documentFichier, nomPropre))
    envoyerJSON(res, 404, { erreur: 'Fichier introuvable' });
}

/** GET /api/manuscrits/:id/fichier — pièce jointe d'un manuscrit (éditeur) */
async function fichierManuscrit(req, res, { segments }) {
  auth.exigerAdmin(req);
  const manuscrit = await soumissionService.manuscritAvecFichier(segments[2]);
  const nom = manuscrit.documentNomOriginal || manuscrit.fichierDocument;
  if (!fichiers.diffuser(res, DOSSIERS.MANUSCRITS, manuscrit.fichierDocument, nom))
    envoyerJSON(res, 404, { erreur: 'Fichier introuvable' });
}

module.exports = { couverture, photoAuteur, telecharger, fichierManuscrit };
