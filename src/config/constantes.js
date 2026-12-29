/**
 * Constantes de la plateforme.
 *
 * 💰 Toute la plateforme fonctionne en GOURDES (HTG) — devise unique.
 *    Les prix du catalogue, les commandes et les paiements sont en HTG.
 */

module.exports = {
  DEVISE: 'HTG',

  /** Durée de validité d'une session client, en jours. */
  JOURS_SESSION: 30,

  /** Plafonds de téléversement, en octets. */
  TAILLE: {
    CORPS_JSON: 1e6,      // requête ordinaire
    CORPS_FICHIER: 40e6,  // requête contenant un document en base64
    PHOTO_AUTEUR: 2e6,
    COUVERTURE: 3e6,
    DOCUMENT: 25e6
  },

  /** Types servis depuis data/fichiers/. */
  TYPES_FICHIERS: {
    png: 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp',
    pdf: 'application/pdf',
    epub: 'application/epub+zip',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  },

  /** Types servis depuis public/. */
  TYPES_MIME: {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2'
  },

  /** Sous-dossiers de data/fichiers/. */
  DOSSIERS: {
    COUVERTURES: 'couvertures',
    DOCUMENTS: 'documents',
    MANUSCRITS: 'manuscrits',
    AUTEURS: 'auteurs'
  }
};
