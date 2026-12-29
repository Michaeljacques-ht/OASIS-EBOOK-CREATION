/**
 * Hachage des mots de passe et génération d'identifiants.
 *
 * Les mots de passe sont hachés avec scrypt (module natif de Node), avec un
 * sel propre à chaque compte, et comparés en temps constant. Aucun mot de
 * passe n'est jamais stocké ni journalisé en clair.
 */

const crypto = require('crypto');

function hacherMotDePasse(motDePasse) {
  const sel = crypto.randomBytes(16).toString('hex');
  const empreinte = crypto.scryptSync(motDePasse, sel, 64).toString('hex');
  return sel + ':' + empreinte;
}

function verifierMotDePasse(motDePasse, stocke) {
  const [sel, empreinte] = String(stocke || '').split(':');
  if (!sel || !empreinte) return false;
  const calcul = crypto.scryptSync(motDePasse, sel, 64);
  const attendu = Buffer.from(empreinte, 'hex');
  return calcul.length === attendu.length && crypto.timingSafeEqual(calcul, attendu);
}

const nouveauJeton = (octets = 32) => crypto.randomBytes(octets).toString('hex');

/** Référence métier lisible : CMD-A1B2C3D4, MAN-A1B2C3, MSG-A1B2C3. */
const nouvelleReference = (prefixe, octets = 4) =>
  prefixe + '-' + crypto.randomBytes(octets).toString('hex').toUpperCase();

/** Identifiant d'URL dérivé d'un titre : « Algèbre 9e année » → « algebre-9e-annee ». */
function limace(texte, longueurMax = 40) {
  return String(texte || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, longueurMax);
}

const emailValide = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(String(e || '').trim());

module.exports = {
  hacherMotDePasse, verifierMotDePasse,
  nouveauJeton, nouvelleReference, limace, emailValide
};
