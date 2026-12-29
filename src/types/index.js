/**
 * Types partagés, décrits en JSDoc.
 *
 * Le projet est en JavaScript : ces définitions servent à l'éditeur et à la
 * relecture. Elles seront reprises telles quelles comme interfaces TypeScript
 * lors du passage à NestJS, sans avoir à redécouvrir les formes.
 */

/**
 * @typedef {Object} Livre
 * @property {string} id            Identifiant d'URL, dérivé du titre
 * @property {string} titre
 * @property {string} auteur
 * @property {number} prix          Gourdes entières
 * @property {string} categorie
 * @property {string} niveau
 * @property {string} matiere
 * @property {number} note
 * @property {number} avis
 * @property {number} ventes
 * @property {number} pages
 * @property {string} taille        « 2,4 Mo »
 * @property {string} langue
 * @property {string} format        PDF, ePub, Papier…
 * @property {string} isbn
 * @property {boolean} enVente      Visible sur OASIS Librairie EBook
 * @property {boolean} editionEduca Visible sur OASIS EBook Édition
 * @property {string[]} motsCles
 * @property {?string} couvertureUrl
 * @property {boolean} documentDisponible
 */

/**
 * @typedef {Object} LigneCommande
 * @property {string} livreId
 * @property {string} titre         Recopié à l'achat, figé
 * @property {number} prix          Recopié à l'achat, figé
 * @property {number} quantite
 */

/**
 * @typedef {Object} EtapeSuivi
 * @property {number} ordre
 * @property {string} libelle
 * @property {?Date} date           null = étape pas encore franchie
 */

/**
 * @typedef {Object} Commande
 * @property {string} id            CMD-XXXXXXXX
 * @property {Date} date
 * @property {string} email
 * @property {number} sousTotal
 * @property {number} remise
 * @property {number} total
 * @property {boolean} paye
 * @property {string} statut
 * @property {LigneCommande[]} articles
 * @property {EtapeSuivi[]} suivi
 */

/**
 * @typedef {Object} Compte
 * @property {string} email         Clé primaire
 * @property {string} nom
 * @property {string} motDePasse    Empreinte scrypt « sel:empreinte »
 * @property {?string} auteurLie    Nom d'auteur au catalogue, si relié
 */

/**
 * @typedef {Object} ProfilAuteur
 * @property {string} nom           Clé primaire : le nom au catalogue
 * @property {string} titreProfessionnel
 * @property {string} biographie
 * @property {string[]} disponiblePour
 * @property {?string} photoUrl
 */

/**
 * Erreur destinée au client : son message sera renvoyé tel quel.
 * @typedef {Error & {code: number, saisie: boolean, details?: Object}} ErreurSaisie
 */

module.exports = {};
