/**
 * Commandes : construction, confirmation de paiement, suivi.
 *
 * Règles conservées à l'identique depuis la version JSON :
 *  — les montants sont en gourdes entières ;
 *  — une commande contenant un exemplaire papier passe par impression,
 *    expédition et livraison ; une commande tout numérique est close dès
 *    le paiement ;
 *  — le compteur de ventes d'un livre n'augmente qu'au paiement confirmé.
 */

const livreRepo = require('../repositories/livre.repository');
const commandeRepo = require('../repositories/commande.repository');
const catalogueRepo = require('../repositories/catalogue.repository');
const { refus } = require('../validators');
const { nouvelleReference } = require('../utils/securite');
const { EVENEMENTS, publier } = require('../events');

/** Une étape de suivi dont le libellé annonce une opération physique. */
const estEtapePhysique = (libelle) => /impression|expédition|livraison/i.test(libelle);

/**
 * Prépare une commande : lignes figées au prix du jour, remise éventuelle,
 * et la liste des étapes de suivi adaptée au contenu du panier.
 */
async function preparer(saisie, { paye = false } = {}) {
  const livres = await livreRepo.parIds(saisie.articles.map((a) => a.id));
  const parId = new Map(livres.map((l) => [l.id, l]));

  let sousTotal = 0;
  const articles = [];
  for (const art of saisie.articles) {
    const livre = parId.get(art.id);
    if (!livre) throw refus(`Livre inconnu : ${art.id}`);
    sousTotal += livre.prix * art.quantite;
    articles.push({
      livreId: livre.id,
      titre: livre.titre,
      prix: livre.prix,
      quantite: art.quantite
    });
  }

  let remise = 0;
  if (saisie.codePromo) {
    const promo = await catalogueRepo.promoParCode(saisie.codePromo);
    if (promo) remise = sousTotal * promo.taux;
  }
  const total = Math.round(sousTotal - remise); // gourdes entières

  const contientPapier = saisie.articles.some((art) => {
    const livre = parId.get(art.id);
    return livre && /papier/i.test(livre.format || '');
  });

  const maintenant = new Date();
  const suivi = [
    { ordre: 0, libelle: 'Commande reçue', date: maintenant },
    {
      ordre: 1,
      libelle: `Paiement confirmé (${saisie.paiement})`,
      date: paye ? maintenant : null
    },
    {
      ordre: 2,
      libelle: 'Livres numériques débloqués dans votre bibliothèque',
      date: paye ? maintenant : null
    }
  ];
  if (contientPapier) {
    suivi.push({ ordre: 3, libelle: 'Impression de vos exemplaires papier', date: null });
    suivi.push({ ordre: 4, libelle: 'Expédition', date: null });
    suivi.push({ ordre: 5, libelle: 'Livraison', date: null });
  } else {
    suivi.push({ ordre: 3, libelle: 'Commande terminée', date: paye ? maintenant : null });
  }

  return {
    commande: {
      id: nouvelleReference('CMD', 4),
      email: saisie.email,
      nom: saisie.nom,
      sousTotal: Math.round(sousTotal),
      remise: Math.round(remise),
      total,
      paiement: saisie.paiement,
      paye,
      statut: paye
        ? (contientPapier ? 'en préparation' : 'terminée')
        : 'en attente de paiement'
    },
    articles,
    suivi,
    contientPapier
  };
}

/** Enregistre la commande préparée. */
async function creer(prete, champsSupplementaires = {}) {
  const commande = await commandeRepo.creer({
    commande: { ...prete.commande, ...champsSupplementaires },
    articles: prete.articles,
    suivi: prete.suivi
  });
  publier(EVENEMENTS.COMMANDE_CREEE, commande);
  return commande;
}

/**
 * Marque une commande payée : date les étapes jusqu'au déblocage de la
 * bibliothèque (et la clôture si tout est numérique), met à jour le statut
 * et incrémente les compteurs de ventes — en une seule transaction.
 */
async function confirmerPaiement(commande, infosTransaction = {}) {
  if (commande.paye) return commande;

  const livres = await livreRepo.parIds(commande.articles.map((a) => a.livreId));
  const contientPapier = livres.some((l) => /papier/i.test(l.format || ''));

  // On date les étapes franchies, en s'arrêtant à la première opération
  // physique : l'impression et la livraison restent à valider à la main.
  const etapesADater = [];
  for (const etape of commande.suivi) {
    if (etape.date) continue;
    if (estEtapePhysique(etape.libelle)) break;
    etapesADater.push(etape.id);
  }

  const confirmee = await commandeRepo.confirmerPaiement({
    id: commande.id,
    donneesCommande: {
      paye: true,
      statut: contientPapier ? 'en préparation' : 'terminée',
      ...infosTransaction
    },
    etapesADater,
    ventes: commande.articles.map((a) => ({ livreId: a.livreId, quantite: a.quantite }))
  });

  publier(EVENEMENTS.COMMANDE_PAYEE, confirmee);
  return confirmee;
}

/** Valide la prochaine étape de suivi restée en attente. */
async function avancer(id) {
  const commande = await commandeRepo.parId(id);
  if (!commande) throw refus('Commande introuvable', 404);

  const prochaine = commande.suivi.find((e) => !e.date);
  if (!prochaine) throw refus('Toutes les étapes sont déjà accomplies');

  await commandeRepo.daterEtape(prochaine.id);
  const resteEnAttente = commande.suivi.some((e) => !e.date && e.id !== prochaine.id);
  const misAJour = await commandeRepo.modifier(id, {
    statut: resteEnAttente ? prochaine.libelle.toLowerCase() : 'terminée'
  });

  publier(EVENEMENTS.COMMANDE_AVANCEE, misAJour);
  return misAJour;
}

const parId = (id) => commandeRepo.parId(id);
const parIdEtEmail = (id, email) => commandeRepo.parIdEtEmail(id, email);
const bibliothequeDe = (email) => commandeRepo.payeesDe(email);
const dernieres = (limite) => commandeRepo.dernieres(limite);

/** Un client a-t-il acheté ce livre ? Donne accès au téléchargement. */
async function aAchete(email, livreId) {
  const commandes = await commandeRepo.payeesDe(email);
  return commandes.some((c) => c.articles.some((a) => a.livreId === livreId));
}

module.exports = {
  preparer, creer, confirmerPaiement, avancer,
  parId, parIdEtEmail, bibliothequeDe, dernieres, aAchete
};
