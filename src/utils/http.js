/**
 * Utilitaires HTTP bas niveau : réponses JSON et lecture du corps de requête.
 */

const { TAILLE } = require('../config/constantes');

function envoyerJSON(res, code, objet) {
  const corps = JSON.stringify(objet);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(corps);
}

/**
 * Lit et décode le corps JSON d'une requête.
 * La limite protège la mémoire du serveur : un document importé passe en
 * base64 dans le corps, d'où une limite relevée sur ces routes-là seulement.
 */
function lireCorps(req, limite = TAILLE.CORPS_JSON) {
  return new Promise((resolve, reject) => {
    let brut = '';
    req.on('data', (morceau) => {
      brut += morceau;
      if (brut.length > limite) {
        req.destroy();
        reject(Object.assign(new Error('Fichier trop volumineux'), { code: 413 }));
      }
    });
    req.on('end', () => {
      try { resolve(brut ? JSON.parse(brut) : {}); }
      catch { reject(Object.assign(new Error('JSON invalide'), { code: 400 })); }
    });
    req.on('error', reject);
  });
}

/** Jeton « Bearer » de l'en-tête Authorization, chaîne vide s'il n'y en a pas. */
function jetonDeLaRequete(req) {
  return String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
}

module.exports = { envoyerJSON, lireCorps, jetonDeLaRequete };
