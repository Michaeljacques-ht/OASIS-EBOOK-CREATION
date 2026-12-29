/**
 * Journal local des retraits marchands PLOP PLOP.
 * Couche repository : seule couche qui parle à PostgreSQL.
 *
 * Les échecs sont conservés autant que les succès, avec l'étape où ils se
 * sont produits : sans cela, un retrait refusé par la passerelle ne laisse
 * aucune trace côté plateforme.
 */

const { prisma } = require('../config/base');

const enregistrer = (donnees) =>
  prisma.retrait.upsert({
    where: { reference: donnees.reference },
    update: donnees,
    create: donnees
  });

const derniers = (limite = 30) =>
  prisma.retrait.findMany({ orderBy: { date: 'desc' }, take: limite });

const parReference = (reference) =>
  prisma.retrait.findUnique({ where: { reference } });

module.exports = { enregistrer, derniers, parReference };
