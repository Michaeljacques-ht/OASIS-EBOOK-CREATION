/**
 * Soumissions reçues : manuscrits d'auteurs, messages de contact, infolettre.
 */

const soumissionRepo = require('../repositories/soumission.repository');
const catalogueRepo = require('../repositories/catalogue.repository');
const { refus } = require('../validators');
const { nouvelleReference } = require('../utils/securite');
const fichiers = require('../utils/fichiers');
const { DOSSIERS, TAILLE } = require('../config/constantes');
const { EVENEMENTS, publier } = require('../events');

/**
 * Enregistre un manuscrit. Le document et la proposition de couverture
 * arrivent en base64 et sont écrits hors de public/ : seuls l'éditeur
 * connecté peut les relire.
 */
async function recevoirManuscrit(champs, piecesJointes = {}) {
  const id = nouvelleReference('MAN', 3);
  const donnees = { ...champs, id, statut: 'reçu' };

  if (piecesJointes.documentBase64) {
    const nom = id + '-manuscrit.' +
      fichiers.extensionDocument(piecesJointes.documentNom);
    fichiers.sauverBase64(DOSSIERS.MANUSCRITS, nom,
      piecesJointes.documentBase64, TAILLE.DOCUMENT);
    donnees.fichierDocument = nom;
    donnees.documentNomOriginal = piecesJointes.documentNom || nom;
  }

  if (piecesJointes.couvertureBase64) {
    const nom = id + '-couverture.' +
      fichiers.extensionImage(piecesJointes.couvertureBase64);
    fichiers.sauverBase64(DOSSIERS.MANUSCRITS, nom,
      piecesJointes.couvertureBase64, TAILLE.COUVERTURE);
    donnees.fichierCouverture = nom;
  }

  const manuscrit = await soumissionRepo.creerManuscrit(donnees);
  publier(EVENEMENTS.MANUSCRIT_RECU, manuscrit);
  return manuscrit;
}

async function manuscritAvecFichier(id) {
  const manuscrit = await soumissionRepo.manuscritParId(id);
  if (!manuscrit) throw refus('Manuscrit introuvable', 404);
  if (!manuscrit.fichierDocument) throw refus('Aucun fichier joint', 404);
  return manuscrit;
}

async function recevoirMessage(champs) {
  const message = await soumissionRepo.creerMessage({
    ...champs,
    id: nouvelleReference('MSG', 3),
    statut: 'nouveau'
  });
  publier(EVENEMENTS.MESSAGE_RECU, message);
  return message;
}

const inscrireInfolettre = (email) => soumissionRepo.inscrireInfolettre(email);

const manuscrits = (limite) => soumissionRepo.manuscrits(limite);
const messages = (limite) => soumissionRepo.messages(limite);

/* ---------- Codes promo (gérés par l'éditeur) ---------- */

const promos = async () =>
  (await catalogueRepo.promos()).map((p) => ({
    code: p.code,
    pourcentage: Math.round(p.taux * 100)
  }));

const enregistrerPromo = async ({ code, pourcentage }) => {
  await catalogueRepo.enregistrerPromo(code, pourcentage / 100);
  return { code, pourcentage };
};

async function supprimerPromo(code) {
  if (!(await catalogueRepo.promoExiste(code))) throw refus('Code introuvable', 404);
  await catalogueRepo.supprimerPromo(code);
  return { ok: true, code };
}

module.exports = {
  recevoirManuscrit, manuscritAvecFichier, recevoirMessage,
  inscrireInfolettre, manuscrits, messages,
  promos, enregistrerPromo, supprimerPromo
};
