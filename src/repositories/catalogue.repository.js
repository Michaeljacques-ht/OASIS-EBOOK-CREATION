/**
 * Catégories du catalogue et codes promo.
 * Couche repository : seule couche qui parle à PostgreSQL.
 */

const { prisma } = require('../config/base');

/** Les catégories sont renvoyées dans l'ordre d'affichage des onglets. */
async function categories() {
  const lignes = await prisma.categorie.findMany({ orderBy: { ordre: 'asc' } });
  return lignes.map((l) => l.nom);
}

const promoParCode = (code) =>
  prisma.codePromo.findUnique({ where: { code: String(code || '').toUpperCase() } });

const promos = () => prisma.codePromo.findMany({ orderBy: { code: 'asc' } });

const enregistrerPromo = (code, taux) =>
  prisma.codePromo.upsert({
    where: { code },
    update: { taux },
    create: { code, taux }
  });

const supprimerPromo = (code) => prisma.codePromo.delete({ where: { code } });

const promoExiste = async (code) =>
  (await prisma.codePromo.count({ where: { code } })) > 0;

module.exports = {
  categories, promoParCode, promos,
  enregistrerPromo, supprimerPromo, promoExiste
};
