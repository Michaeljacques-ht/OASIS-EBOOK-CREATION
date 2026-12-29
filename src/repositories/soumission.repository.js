/**
 * Manuscrits soumis, messages de contact et infolettre.
 * Couche repository : seule couche qui parle à PostgreSQL.
 */

const { prisma } = require('../config/base');

/* ---------- Manuscrits ---------- */

const creerManuscrit = (donnees) => prisma.manuscrit.create({ data: donnees });

const manuscritParId = (id) => prisma.manuscrit.findUnique({ where: { id } });

const manuscrits = (limite = 50) =>
  prisma.manuscrit.findMany({ orderBy: { date: 'desc' }, take: limite });

/* ---------- Messages ---------- */

const creerMessage = (donnees) => prisma.message.create({ data: donnees });

const messages = (limite = 50) =>
  prisma.message.findMany({ orderBy: { date: 'desc' }, take: limite });

/* ---------- Infolettre ---------- */

/** Une inscription déjà présente ne lève pas d'erreur : elle est ignorée. */
const inscrireInfolettre = (email) =>
  prisma.newsletter.upsert({ where: { email }, update: {}, create: { email } });

const compterInfolettre = () => prisma.newsletter.count();

module.exports = {
  creerManuscrit, manuscritParId, manuscrits,
  creerMessage, messages,
  inscrireInfolettre, compterInfolettre
};
