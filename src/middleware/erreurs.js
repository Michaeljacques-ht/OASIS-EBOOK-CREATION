/**
 * Traduction des erreurs en réponses HTTP.
 *
 * Une erreur de saisie porte son message jusqu'au client (il doit savoir quoi
 * corriger). Une erreur interne, en revanche, ne sort jamais telle quelle :
 * elle est journalisée côté serveur et le client reçoit un message neutre,
 * pour ne pas exposer la structure de la base ou un chemin de fichier.
 */

const { envoyerJSON } = require('../utils/http');
const env = require('../config/env');

/** Codes Prisma rencontrés en pratique, traduits en message lisible. */
const CODES_PRISMA = {
  P2002: { code: 409, message: 'Cet enregistrement existe déjà.' },
  P2003: { code: 409, message: 'Cet élément est référencé ailleurs et ne peut pas être modifié.' },
  P2025: { code: 404, message: 'Enregistrement introuvable.' }
};

function traiter(res, erreur, contexte = '') {
  // Erreur de saisie levée par un validateur ou un service.
  if (erreur.saisie || (erreur.code >= 400 && erreur.code < 500)) {
    return envoyerJSON(res, erreur.code || 400, {
      erreur: erreur.message,
      ...(erreur.details || {})
    });
  }

  // Passerelle de paiement injoignable ou en erreur.
  if (erreur.code === 502 || erreur.code === 503) {
    return envoyerJSON(res, erreur.code, {
      erreur: erreur.message,
      ...(erreur.details || {})
    });
  }

  const prisma = CODES_PRISMA[erreur.code];
  if (prisma) {
    console.error(`[erreur] ${contexte} — Prisma ${erreur.code} : ${erreur.message}`);
    return envoyerJSON(res, prisma.code, { erreur: prisma.message });
  }

  // Base injoignable : c'est l'incident à repérer tout de suite sur le VPS.
  if (erreur.code === 'P1001' || erreur.code === 'P1002') {
    console.error(`[erreur] ${contexte} — base PostgreSQL injoignable`);
    return envoyerJSON(res, 503, {
      erreur: 'Service momentanément indisponible. Réessayez dans un instant.'
    });
  }

  console.error(`[erreur] ${contexte} —`, erreur);
  return envoyerJSON(res, 500, {
    erreur: env.ENVIRONNEMENT === 'production'
      ? 'Une erreur interne est survenue.'
      : erreur.message
  });
}

module.exports = { traiter };
