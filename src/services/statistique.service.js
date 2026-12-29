/**
 * Tableau de bord de l'éditeur.
 *
 * Tous les totaux sont calculés par PostgreSQL (SUM, COUNT, generate_series)
 * plutôt qu'en parcourant les commandes en mémoire : le tableau de bord ne
 * ralentira pas à mesure que les ventes s'accumulent.
 */

const commandeRepo = require('../repositories/commande.repository');

async function tableauDeBord() {
  const [totaux, topLivres, ventes30j] = await Promise.all([
    commandeRepo.totaux(),
    commandeRepo.meilleursTitres(5),
    commandeRepo.ventesParJour(30)
  ]);

  return {
    totalVentes: totaux.totalVentes,
    livresVendus: totaux.livresVendus,
    utilisateurs: totaux.utilisateurs,
    commandes: totaux.commandes,
    topLivres,
    ventes30j
  };
}

module.exports = { tableauDeBord };
