/**
 * Accès à PostgreSQL — client Prisma unique pour tout le processus.
 *
 * Règle d'architecture : ce module n'est importé QUE par la couche
 * repositories (src/repositories/). Ni un contrôleur ni un service ne doit
 * requérir ce fichier ; ils passent par les repositories.
 */

const { PrismaClient } = require('@prisma/client');
const env = require('./env');

const prisma = new PrismaClient({
  log: env.ENVIRONNEMENT === 'production'
    ? ['warn', 'error']
    : ['warn', 'error']
});

async function connecter() {
  await prisma.$connect();
  return prisma;
}

async function fermer() {
  await prisma.$disconnect();
}

/** Vérification de disponibilité, utilisée par /api/sante. */
async function pulsation() {
  await prisma.$queryRaw`SELECT 1`;
  return true;
}

module.exports = { prisma, connecter, fermer, pulsation };
