/**
 * Catalogue : consultation, publication, modification, retrait.
 *
 * ★ Un livre publié une seule fois est visible sur OASIS EBook Édition
 *   ET sur OASIS Librairie EBook — c'est le cœur de la plateforme. ★
 */

const livreRepo = require('../repositories/livre.repository');
const { refus } = require('../validators');
const { limace } = require('../utils/securite');
const fichiers = require('../utils/fichiers');
const { DOSSIERS, TAILLE } = require('../config/constantes');
const { EVENEMENTS, publier } = require('../events');

const rechercher = (filtres) => livreRepo.rechercher(filtres);

async function parId(id) {
  const livre = await livreRepo.parId(id);
  if (!livre) throw refus('Livre introuvable', 404);
  return livre;
}

/** ISBN haïtien de secours, quand l'éditeur n'en fournit pas encore. */
const isbnDeSecours = () =>
  '978-99935-' + Math.floor(10 + Math.random() * 90) + '-' + Math.floor(100 + Math.random() * 900);

/** Taille estimée d'après le nombre de pages, en attendant le vrai document. */
const tailleEstimee = (pages) =>
  (Math.round(pages * 0.04 * 10) / 10).toFixed(1).replace('.', ',') + ' Mo';

/**
 * Publie un livre. La couverture et le document arrivent en base64 dans le
 * corps de la requête ; ils sont écrits hors de public/ et ne seront servis
 * qu'au travers d'une route contrôlée.
 */
async function publier_(champs, piecesJointes = {}) {
  const base = limace(champs.titre) || 'livre';
  const id = await livreRepo.identifiantLibre(base);

  const donnees = {
    ...champs,
    id,
    isbn: champs.isbn || isbnDeSecours(),
    taille: champs.taille || tailleEstimee(champs.pages),
    note: 0, avis: 0, ventes: 0,
    enVente: true,      // → visible sur OASIS Librairie EBook
    editionEduca: true  // → visible sur OASIS EBook Édition
  };

  if (piecesJointes.couvertureBase64) {
    const nom = id + '.' + fichiers.extensionImage(piecesJointes.couvertureBase64);
    fichiers.sauverBase64(DOSSIERS.COUVERTURES, nom,
      piecesJointes.couvertureBase64, TAILLE.COUVERTURE);
    donnees.couvertureFichier = nom;
    donnees.couvertureUrl = '/api/couvertures/' + id;
  }

  if (piecesJointes.documentBase64) {
    const nom = id + '.' + fichiers.extensionDocument(piecesJointes.documentNom);
    const octets = fichiers.sauverBase64(DOSSIERS.DOCUMENTS, nom,
      piecesJointes.documentBase64, TAILLE.DOCUMENT);
    donnees.documentFichier = nom;
    donnees.documentDisponible = true;
    donnees.taille = fichiers.tailleLisible(octets); // taille réelle
  }

  const livre = await livreRepo.creer(donnees);
  publier(EVENEMENTS.LIVRE_PUBLIE, livre);
  return livre;
}

async function modifier(id, champs, piecesJointes = {}) {
  const livre = await parId(id);
  const donnees = { ...champs };

  if (piecesJointes.couvertureBase64) {
    const nom = id + '.' + fichiers.extensionImage(piecesJointes.couvertureBase64);
    fichiers.sauverBase64(DOSSIERS.COUVERTURES, nom,
      piecesJointes.couvertureBase64, TAILLE.COUVERTURE);
    donnees.couvertureFichier = nom;
    donnees.couvertureUrl = '/api/couvertures/' + id;
  }

  if (piecesJointes.documentBase64) {
    const nom = id + '.' + fichiers.extensionDocument(piecesJointes.documentNom);
    const octets = fichiers.sauverBase64(DOSSIERS.DOCUMENTS, nom,
      piecesJointes.documentBase64, TAILLE.DOCUMENT);
    donnees.documentFichier = nom;
    donnees.documentDisponible = true;
    donnees.taille = fichiers.tailleLisible(octets);
  }

  void livre;
  return livreRepo.modifier(id, donnees);
}

/**
 * Retire un livre et ses fichiers. PostgreSQL refuse la suppression si le
 * livre figure dans une commande (onDelete: Restrict) : une facture déjà
 * émise ne doit pas se retrouver avec une ligne orpheline.
 */
async function retirer(id) {
  const livre = await parId(id);
  try {
    await livreRepo.supprimer(id);
  } catch (e) {
    if (e.code === 'P2003' || e.code === 'P2014')
      throw refus(
        'Ce livre figure dans des commandes déjà passées : il ne peut pas être ' +
        'supprimé. Retirez-le de la vente pour le masquer du catalogue.', 409);
    throw e;
  }
  fichiers.supprimerFichiers([
    [DOSSIERS.COUVERTURES, livre.couvertureFichier],
    [DOSSIERS.DOCUMENTS, livre.documentFichier]
  ]);
  publier(EVENEMENTS.LIVRE_RETIRE, livre);
  return livre;
}

module.exports = { rechercher, parId, publier: publier_, modifier, retirer };
