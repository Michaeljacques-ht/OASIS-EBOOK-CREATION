/**
 * Paiements et retraits par la passerelle PLOP PLOP.
 *
 * Module partagé avec Konekte : plopplop.js, laissé à la racine du projet.
 * ⚠️ Les clés vivent dans PLOP_CLIENT_ID / PLOP_CLIENT_SECRET (ou .env),
 *    jamais dans le code.
 */

const plopplop = require('../../plopplop.js');
const commandeService = require('./commande.service');
const retraitRepo = require('../repositories/retrait.repository');
const { refus } = require('../validators');
const { DEVISE } = require('../config/constantes');
const { EVENEMENTS, publier } = require('../events');

const PLOP = plopplop.PLOP;
const active = () => plopplop.passerelleActive();

const configurationPublique = () => ({
  active: active(),
  devise: DEVISE,
  methodes: plopplop.METHODES
});

function exigerPasserelle() {
  if (!active())
    throw refus(
      'Passerelle non configurée (PLOP_CLIENT_ID / PLOP_CLIENT_SECRET)', 503);
}

/** Crée la commande puis ouvre la transaction chez PLOP PLOP. */
async function initier(saisie) {
  exigerPasserelle();
  const prete = await commandeService.preparer(saisie, { paye: false });

  const resultat = await plopplop.initierPaiement({
    reference: prete.commande.id,  // notre référence CMD-XXXXXXXX
    montant: prete.commande.total, // gourdes
    methode: saisie.methode
  });
  if (!resultat.ok)
    throw Object.assign(new Error(resultat.error), {
      code: 502, details: { codePasserelle: resultat.codePasserelle }
    });

  const commande = await commandeService.creer(prete, {
    methodePasserelle: resultat.methode,
    transactionId: resultat.transactionId,
    modePaiement: 'PLOP PLOP'
  });

  return {
    reference: commande.id,
    montant: commande.total,
    devise: DEVISE,
    urlPaiement: resultat.urlPaiement,
    transactionId: commande.transactionId
  };
}

/** Interroge la passerelle et confirme la commande si le paiement est passé. */
async function verifier(reference) {
  const commande = await commandeService.parId(reference);
  if (!commande) throw refus('Commande introuvable', 404);
  if (commande.paye)
    return { paye: true, statut: commande.statut, commande };

  exigerPasserelle();
  const verif = await plopplop.verifierPaiement(commande.id);
  if (!verif.ok) throw Object.assign(new Error(verif.error), { code: 502 });

  if (!verif.paye) {
    return {
      paye: false,
      statut: 'en attente de paiement',
      message: verif.message || 'Paiement non encore confirmé par la passerelle'
    };
  }

  const infos = verif.infos || {};
  const confirmee = await commandeService.confirmerPaiement(commande, {
    transactionId: infos.transactionId || commande.transactionId,
    methodePasserelle: infos.methode || commande.methodePasserelle,
    dateTransaction: infos.dateTransaction || ''
  });
  return { paye: true, statut: confirmee.statut, commande: confirmee };
}

/** Paiement simulé — mode démonstration, quand la passerelle n'est pas branchée. */
async function simuler(saisie) {
  const prete = await commandeService.preparer(saisie, { paye: true });
  const commande = await commandeService.creer(prete, { modePaiement: 'simulé' });
  // Les compteurs de ventes suivent le même chemin qu'un vrai paiement.
  for (const article of prete.articles) {
    await require('../repositories/livre.repository')
      .ajouterVentes(article.livreId, article.quantite);
  }
  publier(EVENEMENTS.COMMANDE_PAYEE, commande);
  return commande;
}

/**
 * Retrait marchand : trois étapes chez PLOP PLOP, signées en HMAC-SHA256.
 * Succès comme échecs sont journalisés en base.
 */
async function retirer(saisie) {
  exigerPasserelle();
  const reference = saisie.reference || plopplop.nouvelleReferenceRetrait();

  const resultat = await plopplop.retirer({
    montant: saisie.montant,
    methode: saisie.methode,
    destinataire: saisie.destinataire,
    reference
  });

  // Refus de validation locale (montant ou numéro) : rien n'a été tenté,
  // donc rien à journaliser.
  if (!resultat.ok && !resultat.etape) throw refus(resultat.error);

  const journal = resultat.ok
    ? { ...resultat.retrait, succes: true, statut: resultat.retrait.statut || 'réussi' }
    : {
        reference: resultat.reference || reference,
        montant: Math.round(parseFloat(saisie.montant) * 100) / 100,
        methode: saisie.methode,
        destinataire: String(saisie.destinataire || '').replace(/\D/g, ''),
        succes: false,
        statut: 'échec',
        transactionId: null,
        frais: null,
        soldeApres: null,
        message: resultat.error || '',
        codeErreur: resultat.codeErreur || null,
        etape: resultat.etape || null
      };
  delete journal.date; // la base l'horodate elle-même

  const enregistre = await retraitRepo.enregistrer(journal);
  publier(EVENEMENTS.RETRAIT_EFFECTUE, enregistre);
  return { ok: resultat.ok, journal: enregistre };
}

async function verifierRetrait(reference) {
  exigerPasserelle();
  const verif = await plopplop.verifierRetrait(reference);
  if (!verif.ok && verif.error)
    throw Object.assign(new Error(verif.error), { code: 502 });
  return { ok: verif.ok, infos: verif.infos || {} };
}

const historiqueRetraits = async (limite) => ({
  passerelleActive: active(),
  retraits: await retraitRepo.derniers(limite)
});

module.exports = {
  PLOP, active, configurationPublique,
  initier, verifier, simuler,
  retirer, verifierRetrait, historiqueRetraits
};
