/**
 * Fiches publiques des auteurs.
 * Couche repository : seule couche qui parle à PostgreSQL.
 */

const { prisma } = require('../config/base');

const parNom = (nom) => prisma.auteurProfil.findUnique({ where: { nom } });

/** Tous les profils, indexés par nom d'auteur. */
async function tousParNom() {
  const profils = await prisma.auteurProfil.findMany();
  const table = new Map();
  for (const p of profils) table.set(p.nom, p);
  return table;
}

/**
 * Crée la fiche si elle n'existe pas, la complète sinon : l'auteur remplit
 * son profil champ par champ, en plusieurs fois.
 */
const enregistrer = (nom, champs) =>
  prisma.auteurProfil.upsert({
    where: { nom },
    update: champs,
    create: { nom, ...champs }
  });

module.exports = { parNom, tousParNom, enregistrer };
