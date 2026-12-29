/**
 * Comptes clients, sessions et favoris.
 * Couche repository : seule couche qui parle à PostgreSQL.
 */

const { prisma } = require('../config/base');

/* ---------- Comptes ---------- */

const parEmail = (email) => prisma.compte.findUnique({ where: { email } });

const existe = async (email) =>
  (await prisma.compte.count({ where: { email } })) > 0;

const creer = (donnees) => prisma.compte.create({ data: donnees });

const modifier = (email, donnees) => prisma.compte.update({ where: { email }, data: donnees });

/** Compte relié à un nom d'auteur du catalogue, s'il en existe un. */
const parAuteurLie = (auteurLie) => prisma.compte.findFirst({ where: { auteurLie } });

/** Délie tous les comptes rattachés à cet auteur, sauf celui indiqué. */
const delierAutresComptes = (auteurLie, emailConserve) =>
  prisma.compte.updateMany({
    where: { auteurLie, NOT: { email: emailConserve } },
    data: { auteurLie: null }
  });

const compter = () => prisma.compte.count();

/* ---------- Sessions ---------- */

/**
 * Les jetons vivent en base : une session survit au redémarrage du serveur,
 * ce qui compte sur un VPS où le service peut être relancé à chaud.
 */
async function creerSession(email, jeton, expire) {
  // Purge opportuniste des sessions expirées, à chaque nouvelle connexion.
  await prisma.session.deleteMany({ where: { expire: { lt: new Date() } } });
  return prisma.session.create({ data: { jeton, email, expire } });
}

/** Compte rattaché à un jeton valide, ou null (jeton inconnu ou expiré). */
async function compteParJeton(jeton) {
  if (!jeton) return null;
  const session = await prisma.session.findUnique({
    where: { jeton },
    include: { compte: true }
  });
  if (!session || session.expire.getTime() < Date.now()) return null;
  return session.compte;
}

const supprimerSession = (jeton) =>
  prisma.session.deleteMany({ where: { jeton } });

/** Révoque toutes les sessions d'un compte sauf celle en cours. */
const revoquerAutresSessions = (email, jetonConserve) =>
  prisma.session.deleteMany({
    where: { email, NOT: { jeton: jetonConserve } }
  });

/* ---------- Favoris ---------- */

async function basculerFavori(email, livreId) {
  const existant = await prisma.favori.findUnique({
    where: { email_livreId: { email, livreId } }
  });
  if (existant) {
    await prisma.favori.delete({ where: { email_livreId: { email, livreId } } });
    return false;
  }
  await prisma.favori.create({ data: { email, livreId } });
  return true;
}

async function identifiantsFavoris(email) {
  const lignes = await prisma.favori.findMany({
    where: { email },
    select: { livreId: true },
    orderBy: { ajoute: 'asc' }
  });
  return lignes.map((l) => l.livreId);
}

/** Les livres favoris, dans l'ordre où ils ont été ajoutés. */
async function livresFavoris(email) {
  const lignes = await prisma.favori.findMany({
    where: { email },
    include: { livre: true },
    orderBy: { ajoute: 'asc' }
  });
  return lignes.map((l) => l.livre);
}

module.exports = {
  parEmail, existe, creer, modifier, parAuteurLie, delierAutresComptes, compter,
  creerSession, compteParJeton, supprimerSession, revoquerAutresSessions,
  basculerFavori, identifiantsFavoris, livresFavoris
};
