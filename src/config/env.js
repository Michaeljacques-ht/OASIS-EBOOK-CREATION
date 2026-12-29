/**
 * Configuration — lecture du fichier .env puis exposition typée.
 *
 * Les variables déjà présentes dans l'environnement gardent la priorité :
 * sur le VPS OVH, systemd fournit les secrets et le fichier .env sert
 * surtout au développement local.
 *
 * Le fichier .env ne doit JAMAIS être versionné (voir .gitignore).
 */

const fs = require('fs');
const path = require('path');

const RACINE = path.resolve(__dirname, '..', '..');

function chargerFichierEnv() {
  const fichier = path.join(RACINE, '.env');
  if (!fs.existsSync(fichier)) return false;
  for (const ligne of fs.readFileSync(fichier, 'utf8').split(/\r?\n/)) {
    const nette = ligne.trim();
    if (!nette || nette.startsWith('#')) continue;
    const sep = nette.indexOf('=');
    if (sep < 1) continue;
    const cle = nette.slice(0, sep).trim();
    let valeur = nette.slice(sep + 1).trim();
    if ((valeur.startsWith('"') && valeur.endsWith('"')) ||
        (valeur.startsWith("'") && valeur.endsWith("'"))) valeur = valeur.slice(1, -1);
    if (process.env[cle] === undefined) process.env[cle] = valeur;
  }
  return true;
}

const charge = chargerFichierEnv();

const env = {
  RACINE,
  PUBLIC: path.join(RACINE, 'public'),
  FICHIERS: process.env.DOSSIER_FICHIERS || path.join(RACINE, 'data', 'fichiers'),

  PORT: parseInt(process.env.PORT, 10) || 3000,
  HOTE: process.env.HOTE || '0.0.0.0',
  ENVIRONNEMENT: process.env.NODE_ENV || 'development',

  DATABASE_URL: process.env.DATABASE_URL || '',
  ADMIN_MDP: process.env.ADMIN_MDP || 'educa2026',

  chargeDepuisFichier: charge
};

/**
 * Contrôles au démarrage : mieux vaut refuser de démarrer que de servir une
 * plateforme marchande dont la base est absente ou le mot de passe admin
 * resté sur sa valeur de démonstration.
 */
env.verifier = function verifier() {
  const problemes = [];
  if (!env.DATABASE_URL)
    problemes.push('DATABASE_URL est absente : la base PostgreSQL est introuvable.');
  if (env.ENVIRONNEMENT === 'production' && env.ADMIN_MDP === 'educa2026')
    problemes.push('ADMIN_MDP est resté sur le mot de passe de démonstration.');
  return problemes;
};

module.exports = env;
