/**
 * Accès aux livres du catalogue.
 * Couche repository : seule couche qui parle à PostgreSQL.
 */

const { prisma } = require('../config/base');

/** Tri du catalogue. « populaire » (défaut) = les plus vendus d'abord. */
const TRIS = {
  'prix-asc': [{ prix: 'asc' }],
  'prix-desc': [{ prix: 'desc' }],
  'note': [{ note: 'desc' }],
  'populaire': [{ ventes: 'desc' }]
};

/**
 * Catalogue filtré. Les filtres sont appliqués par PostgreSQL, et non en
 * mémoire comme avec l'ancienne base JSON : le serveur ne charge plus les
 * 10 000 livres visés pour en afficher douze.
 */
async function rechercher(filtres = {}) {
  const where = {};

  if (filtres.boutique === 'librairie') where.enVente = true;
  if (filtres.boutique === 'livre') where.editionEduca = true;
  if (filtres.categorie && filtres.categorie !== 'Tous') where.categorie = filtres.categorie;
  if (filtres.niveau && filtres.niveau !== 'Tous les niveaux') where.niveau = filtres.niveau;
  if (filtres.matiere && filtres.matiere !== 'Toutes les matières') where.matiere = filtres.matiere;
  if (filtres.nouveaute) where.nouveaute = true;

  if (filtres.q) {
    // Recherche insensible à la casse sur titre, auteur et ISBN.
    where.OR = [
      { titre: { contains: filtres.q, mode: 'insensitive' } },
      { auteur: { contains: filtres.q, mode: 'insensitive' } },
      { isbn: { contains: filtres.q, mode: 'insensitive' } }
    ];
  }

  return prisma.livre.findMany({
    where,
    orderBy: TRIS[filtres.tri] || TRIS.populaire,
    take: filtres.limite || undefined,
    skip: filtres.decalage || undefined
  });
}

const parId = (id) => prisma.livre.findUnique({ where: { id } });

const parIds = (ids) => prisma.livre.findMany({ where: { id: { in: ids } } });

const parAuteur = (auteur, seulementEdition = false) =>
  prisma.livre.findMany({
    where: seulementEdition ? { auteur, editionEduca: true } : { auteur },
    orderBy: { titre: 'asc' }
  });

/** Noms d'auteurs distincts publiés par la maison d'édition. */
async function nomsAuteurs() {
  const lignes = await prisma.livre.findMany({
    where: { editionEduca: true },
    select: { auteur: true },
    distinct: ['auteur'],
    orderBy: { auteur: 'asc' }
  });
  return lignes.map((l) => l.auteur);
}

const existeAuteur = async (auteur) =>
  (await prisma.livre.count({ where: { auteur } })) > 0;

const compterParAuteur = (auteur) => prisma.livre.count({ where: { auteur } });

/** Identifiant libre dérivé du titre : « algebre », puis « algebre-2 »… */
async function identifiantLibre(base) {
  let id = base || 'livre';
  let n = 2;
  while (await prisma.livre.findUnique({ where: { id }, select: { id: true } })) {
    id = `${base}-${n++}`;
  }
  return id;
}

const creer = (donnees) => prisma.livre.create({ data: donnees });

const modifier = (id, donnees) => prisma.livre.update({ where: { id }, data: donnees });

const supprimer = (id) => prisma.livre.delete({ where: { id } });

/** Incrémente le compteur de ventes — appelé à la confirmation d'un paiement. */
const ajouterVentes = (id, quantite) =>
  prisma.livre.update({ where: { id }, data: { ventes: { increment: quantite } } });

const compter = () => prisma.livre.count();

module.exports = {
  rechercher, parId, parIds, parAuteur, nomsAuteurs, existeAuteur,
  compterParAuteur, identifiantLibre, creer, modifier, supprimer,
  ajouterVentes, compter
};
