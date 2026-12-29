/**
 * Événements internes de la plateforme.
 *
 * Les services annoncent ce qui vient de se produire ; les abonnés en tirent
 * les conséquences qui ne doivent pas bloquer la réponse HTTP (journalisation,
 * courriels à venir, synchronisation avec les autres plateformes de
 * l'écosystème). Un abonné qui échoue n'interrompt jamais la requête.
 */

const { EventEmitter } = require('events');

const bus = new EventEmitter();
bus.setMaxListeners(50);

const EVENEMENTS = {
  COMMANDE_CREEE: 'commande.creee',
  COMMANDE_PAYEE: 'commande.payee',
  COMMANDE_AVANCEE: 'commande.avancee',
  COMPTE_CREE: 'compte.cree',
  LIVRE_PUBLIE: 'livre.publie',
  LIVRE_RETIRE: 'livre.retire',
  MANUSCRIT_RECU: 'manuscrit.recu',
  MESSAGE_RECU: 'message.recu',
  RETRAIT_EFFECTUE: 'retrait.effectue',
  AUTEUR_LIE: 'auteur.lie'
};

/** Publie un événement sans jamais faire échouer l'appelant. */
function publier(nom, charge) {
  try { bus.emit(nom, charge); }
  catch (e) { console.error(`[événements] ${nom} :`, e.message); }
}

const sAbonner = (nom, abonne) => bus.on(nom, (charge) => {
  try { abonne(charge); }
  catch (e) { console.error(`[événements] abonné de ${nom} :`, e.message); }
});

/* Journal par défaut : une ligne par événement marquant, pour pouvoir
   reconstituer ce qui s'est passé sans ouvrir la base. */
const horodatage = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

sAbonner(EVENEMENTS.COMMANDE_PAYEE, (c) =>
  console.log(`[${horodatage()}] commande payée ${c.id} — ${c.total} HTG — ${c.email}`));
sAbonner(EVENEMENTS.LIVRE_PUBLIE, (l) =>
  console.log(`[${horodatage()}] livre publié ${l.id} — « ${l.titre} »`));
sAbonner(EVENEMENTS.LIVRE_RETIRE, (l) =>
  console.log(`[${horodatage()}] livre retiré ${l.id} — « ${l.titre} »`));
sAbonner(EVENEMENTS.MANUSCRIT_RECU, (m) =>
  console.log(`[${horodatage()}] manuscrit reçu ${m.id} — « ${m.titre} » — ${m.email}`));
sAbonner(EVENEMENTS.RETRAIT_EFFECTUE, (r) =>
  console.log(`[${horodatage()}] retrait ${r.reference} — ${r.statut} — ${r.montant} HTG`));

module.exports = { EVENEMENTS, publier, sAbonner };
