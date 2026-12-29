/**
 * Commandes, lignes de commande et étapes de suivi.
 * Couche repository : seule couche qui parle à PostgreSQL.
 */

const { prisma } = require('../config/base');

/** Une commande se lit toujours avec ses lignes et ses étapes dans l'ordre. */
const AVEC_DETAIL = {
  articles: { orderBy: { id: 'asc' } },
  suivi: { orderBy: { ordre: 'asc' } }
};

/**
 * Crée la commande, ses lignes et ses étapes en une seule transaction :
 * on ne veut jamais d'une commande enregistrée sans ses articles si la
 * connexion tombe au milieu.
 */
function creer({ commande, articles, suivi }) {
  return prisma.commande.create({
    data: {
      ...commande,
      articles: { create: articles },
      suivi: { create: suivi }
    },
    include: AVEC_DETAIL
  });
}

const parId = (id) =>
  prisma.commande.findUnique({ where: { id }, include: AVEC_DETAIL });

const parIdEtEmail = (id, email) =>
  prisma.commande.findFirst({ where: { id, email }, include: AVEC_DETAIL });

/** Bibliothèque d'un client : ses commandes payées, la plus récente d'abord. */
const payeesDe = (email) =>
  prisma.commande.findMany({
    where: { email, paye: true },
    include: AVEC_DETAIL,
    orderBy: { date: 'desc' }
  });

const dernieres = (limite = 50) =>
  prisma.commande.findMany({
    include: AVEC_DETAIL,
    orderBy: { date: 'desc' },
    take: limite
  });

const toutesPayees = () =>
  prisma.commande.findMany({ where: { paye: true }, include: AVEC_DETAIL });

const modifier = (id, donnees) =>
  prisma.commande.update({ where: { id }, data: donnees, include: AVEC_DETAIL });

/**
 * Confirme un paiement : marque la commande payée, date les étapes
 * franchies et incrémente les compteurs de ventes — le tout dans une
 * transaction, pour que les ventes ne puissent pas diverger du paiement.
 */
function confirmerPaiement({ id, donneesCommande, etapesADater, ventes }) {
  return prisma.$transaction(async (tx) => {
    for (const etapeId of etapesADater) {
      await tx.etapeSuivi.update({ where: { id: etapeId }, data: { date: new Date() } });
    }
    for (const { livreId, quantite } of ventes) {
      await tx.livre.update({
        where: { id: livreId },
        data: { ventes: { increment: quantite } }
      });
    }
    return tx.commande.update({
      where: { id },
      data: donneesCommande,
      include: AVEC_DETAIL
    });
  });
}

/** Date l'étape de suivi indiquée (validation manuelle par l'éditeur). */
const daterEtape = (etapeId) =>
  prisma.etapeSuivi.update({ where: { id: etapeId }, data: { date: new Date() } });

/* ---------- Agrégats pour le tableau de bord ---------- */

/**
 * Totaux calculés par PostgreSQL plutôt qu'en mémoire : le tableau de bord
 * ne dépend plus du nombre de commandes enregistrées.
 */
async function totaux() {
  const [agregat, clients] = await Promise.all([
    prisma.commande.aggregate({ where: { paye: true }, _sum: { total: true }, _count: true }),
    prisma.commande.findMany({
      where: { paye: true }, select: { email: true }, distinct: ['email']
    })
  ]);
  const quantites = await prisma.ligneCommande.aggregate({
    where: { commande: { paye: true } },
    _sum: { quantite: true }
  });
  return {
    totalVentes: agregat._sum.total || 0,
    commandes: agregat._count || 0,
    utilisateurs: clients.length,
    livresVendus: quantites._sum.quantite || 0
  };
}

/** Les cinq titres qui ont rapporté le plus. */
async function meilleursTitres(limite = 5) {
  const lignes = await prisma.$queryRaw`
    SELECT l.titre,
           SUM(l.prix * l.quantite)::int AS montant,
           SUM(l.quantite)::int          AS quantite
      FROM ligne_commande l
      JOIN commande c ON c.id = l.commande_id
     WHERE c.paye = true
     GROUP BY l.titre
     ORDER BY montant DESC
     LIMIT ${limite}`;
  return lignes;
}

/** Chiffre d'affaires par jour sur les 30 derniers jours, trous compris. */
async function ventesParJour(jours = 30) {
  return prisma.$queryRaw`
    SELECT to_char(j.jour, 'YYYY-MM-DD') AS date,
           COALESCE(SUM(c.total), 0)::int AS montant
      FROM generate_series(
             (CURRENT_DATE - (${jours - 1} || ' days')::interval)::date,
             CURRENT_DATE,
             '1 day'::interval) AS j(jour)
      LEFT JOIN commande c
             ON c.paye = true
            AND c.date >= j.jour
            AND c.date <  j.jour + interval '1 day'
     GROUP BY j.jour
     ORDER BY j.jour`;
}

module.exports = {
  creer, parId, parIdEtEmail, payeesDe, dernieres, toutesPayees,
  modifier, confirmerPaiement, daterEtape,
  totaux, meilleursTitres, ventesParJour
};
