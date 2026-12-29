/**
 * OASIS EBook Création — serveur unifié
 * ------------------------------------
 * OASIS Librairie EBook  →  /librairie/
 * OASIS EBook Édition    →  /livre/
 *
 * Node.js + PostgreSQL (Prisma). Un livre publié une seule fois apparaît
 * sur les deux plateformes.
 *
 * © EDUCA Technologie
 */

const http = require('http');

const env = require('./config/env');
const { DEVISE } = require('./config/constantes');
const { connecter, fermer } = require('./config/base');
const { resoudre } = require('./routes');
const statique = require('./middleware/statique');
const erreurs = require('./middleware/erreurs');
const { envoyerJSON } = require('./utils/http');
const paiementService = require('./services/paiement.service');

async function traiterRequete(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname.startsWith('/api/')) {
    const segments = url.pathname.split('/').filter(Boolean);
    const traitement = resoudre(req.method, segments);
    if (!traitement) return envoyerJSON(res, 404, { erreur: 'Route API inconnue' });
    try {
      return await traitement(req, res, { url, segments });
    } catch (e) {
      return erreurs.traiter(res, e, `${req.method} ${url.pathname}`);
    }
  }

  if (url.pathname === '/') {
    res.writeHead(302, { Location: '/librairie/' });
    return res.end();
  }

  try {
    return await statique.servir(res, decodeURIComponent(url.pathname), url);
  } catch (e) {
    return erreurs.traiter(res, e, `GET ${url.pathname}`);
  }
}

const serveur = http.createServer((req, res) => {
  traiterRequete(req, res).catch((e) => erreurs.traiter(res, e, 'requête'));
});

async function demarrer() {
  const problemes = env.verifier();
  if (problemes.length) {
    console.error('\n✗ Configuration incomplète :');
    for (const p of problemes) console.error('  — ' + p);
    console.error('\nVoir .env.exemple.\n');
    process.exit(1);
  }

  try {
    await connecter();
    console.log('✓ PostgreSQL connecté');
  } catch (e) {
    console.error('✗ PostgreSQL injoignable :', e.message);
    console.error('  Vérifiez DATABASE_URL et que le service postgresql tourne.');
    process.exit(1);
  }

  serveur.listen(env.PORT, env.HOTE, () => {
    const librairie = `http://localhost:${env.PORT}/librairie/`;
    const edition = `http://localhost:${env.PORT}/livre/`;
    console.log(`
╔══════════════════════════════════════════════════════════╗
║            OASIS EBook Création — en service              ║
╠══════════════════════════════════════════════════════════╣
║  Librairie  →  ${librairie.padEnd(42)}║
║  Édition    →  ${edition.padEnd(42)}║
╚══════════════════════════════════════════════════════════╝
   Devise : ${DEVISE}   ·   Environnement : ${env.ENVIRONNEMENT}
   Passerelle PLOP PLOP : ${paiementService.active() ? 'active' : 'non configurée (mode démonstration)'}
`);
  });
}

/** Arrêt propre : on laisse les requêtes en cours se terminer. */
function arreter(signal) {
  console.log(`\n${signal} reçu — arrêt en cours…`);
  serveur.close(async () => {
    await fermer();
    console.log('✓ Arrêt propre');
    process.exit(0);
  });
  // Filet de sécurité si une connexion traîne.
  setTimeout(() => process.exit(0), 10000).unref();
}

process.on('SIGTERM', () => arreter('SIGTERM'));
process.on('SIGINT', () => arreter('SIGINT'));

module.exports = { serveur, demarrer, traiterRequete };

if (require.main === module) demarrer();
