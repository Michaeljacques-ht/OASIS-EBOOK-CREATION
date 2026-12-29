/**
 * Fiches d'auteurs.
 *
 * Le parcours : l'auteur crée un compte client ordinaire, l'éditeur relie ce
 * compte à son nom au catalogue, puis l'auteur remplit lui-même sa fiche.
 * Tant qu'il ne l'a pas remplie, rien n'apparaît côté public.
 */

const auteurRepo = require('../repositories/auteur.repository');
const livreRepo = require('../repositories/livre.repository');
const compteRepo = require('../repositories/compte.repository');
const { refus } = require('../validators');
const { limace } = require('../utils/securite');
const fichiers = require('../utils/fichiers');
const { DOSSIERS, TAILLE } = require('../config/constantes');
const { EVENEMENTS, publier } = require('../events');

/** Annuaire : tous les auteurs publiés par la maison, avec leurs titres. */
async function annuaire() {
  const [noms, profils] = await Promise.all([
    livreRepo.nomsAuteurs(),
    auteurRepo.tousParNom()
  ]);
  return Promise.all(noms.map(async (nom) => ({
    nom,
    livres: await livreRepo.parAuteur(nom, true),
    profil: profils.get(nom) || null
  })));
}

async function fiche(nom) {
  const livres = await livreRepo.parAuteur(nom, true);
  if (!livres.length) throw refus('Auteur introuvable', 404);
  return { nom, livres, profil: await auteurRepo.parNom(nom) };
}

/** Espace auteur du compte connecté, ou null si le compte n'est pas relié. */
async function espaceDe(compte) {
  if (!compte.auteurLie) return null;
  return {
    auteur: compte.auteurLie,
    profil: await auteurRepo.parNom(compte.auteurLie),
    livres: await livreRepo.compterParAuteur(compte.auteurLie)
  };
}

/** L'auteur enregistre sa fiche ; le portrait arrive en base64. */
async function enregistrerFiche(compte, champs, photoBase64) {
  if (!compte.auteurLie)
    throw refus("Votre compte n'est pas relié à une fiche d'auteur", 403);

  const donnees = { ...champs };
  if (photoBase64) {
    const nom = limace(compte.auteurLie, 80) + '.' + fichiers.extensionImage(photoBase64);
    fichiers.sauverBase64(DOSSIERS.AUTEURS, nom, photoBase64, TAILLE.PHOTO_AUTEUR);
    donnees.photoFichier = nom;
    donnees.photoUrl = '/api/auteurs-photo/' + encodeURIComponent(nom);
  }
  return auteurRepo.enregistrer(compte.auteurLie, donnees);
}

/** L'éditeur relie (ou délie) un compte client à un nom d'auteur. */
async function lierCompte(email, auteur) {
  const compte = await compteRepo.parEmail(email);
  if (!compte)
    throw refus(
      "Aucun compte client avec cet email. L'auteur doit d'abord créer son " +
      'compte sur la librairie.', 404);
  if (auteur && !(await livreRepo.existeAuteur(auteur)))
    throw refus("Aucun livre publié sous ce nom d'auteur", 404);

  // La fiche doit exister avant la liaison : la clé étrangère du compte
  // pointe dessus.
  if (auteur && !(await auteurRepo.parNom(auteur)))
    await auteurRepo.enregistrer(auteur, {});

  // Un auteur, un seul compte. Sans cela, relier un nouveau compte laissait
  // l'ancien relié lui aussi, et l'espace éditeur affichait l'un des deux
  // au hasard.
  if (auteur) await compteRepo.delierAutresComptes(auteur, email);

  const misAJour = await compteRepo.modifier(email, { auteurLie: auteur || null });
  publier(EVENEMENTS.AUTEUR_LIE, { email, auteur: misAJour.auteurLie });
  return { email, auteur: misAJour.auteurLie };
}

/** Vue éditeur : qui est relié, qui a rempli sa fiche, combien de titres. */
async function liaisons() {
  const [noms, profils] = await Promise.all([
    livreRepo.nomsAuteurs(),
    auteurRepo.tousParNom()
  ]);
  return Promise.all(noms.map(async (nom) => {
    const compte = await compteRepo.parAuteurLie(nom);
    const profil = profils.get(nom);
    return {
      nom,
      email: compte ? compte.email : null,
      profilRempli: !!(profil && profil.biographie),
      livres: await livreRepo.compterParAuteur(nom)
    };
  }));
}

module.exports = { annuaire, fiche, espaceDe, enregistrerFiche, lierCompte, liaisons };
