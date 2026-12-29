/**
 * Fichiers téléversés : couvertures, documents, manuscrits, portraits.
 *
 * Ils vivent hors de public/, dans data/fichiers/, et ne sont donc jamais
 * servis en statique : seule une route API peut les diffuser, après contrôle
 * des droits. Sur le VPS OVH ce dossier est sauvegardé avec la base.
 */

const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { TYPES_FICHIERS } = require('../config/constantes');

function dossierDe(sousDossier) {
  return path.join(env.FICHIERS, sousDossier);
}

/** Écrit une image ou un document reçu en data-URL base64. Renvoie sa taille. */
function sauverBase64(sousDossier, nomFichier, dataURL, maxOctets) {
  const virgule = dataURL.indexOf(',');
  const donnees = Buffer.from(virgule >= 0 ? dataURL.slice(virgule + 1) : dataURL, 'base64');
  if (donnees.length > maxOctets)
    throw Object.assign(
      new Error(`Fichier trop volumineux (max ${Math.round(maxOctets / 1e6)} Mo)`),
      { code: 413 });
  const dossier = dossierDe(sousDossier);
  fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, path.basename(nomFichier)), donnees);
  return donnees.length;
}

function extensionImage(dataURL) {
  const m = /^data:([\w/+.-]+);base64,/.exec(dataURL || '');
  const table = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
  return (m && table[m[1]]) || 'jpg';
}

function extensionDocument(nom) {
  const ext = path.extname(nom || '').toLowerCase().slice(1);
  return ['pdf', 'epub', 'docx'].includes(ext) ? ext : 'pdf';
}

/**
 * Diffuse un fichier. `telechargement` est le nom proposé à l'enregistrement ;
 * sans lui, le fichier s'affiche et peut être mis en cache une heure.
 */
function diffuser(res, sousDossier, nomFichier, telechargement) {
  const chemin = path.join(dossierDe(sousDossier), path.basename(nomFichier));
  if (!fs.existsSync(chemin)) return false;
  const ext = path.extname(nomFichier).toLowerCase().slice(1);
  const entetes = { 'Content-Type': TYPES_FICHIERS[ext] || 'application/octet-stream' };
  if (telechargement) {
    // RFC 5987 : les titres haïtiens contiennent des accents, que l'ancienne
    // forme `filename="…"` seule transmet mal.
    entetes['Content-Disposition'] =
      `attachment; filename*=UTF-8''${encodeURIComponent(telechargement)}`;
  } else {
    entetes['Cache-Control'] = 'public, max-age=3600';
  }
  res.writeHead(200, entetes);
  fs.createReadStream(chemin).pipe(res);
  return true;
}

/** Supprime les fichiers rattachés à un livre retiré du catalogue. */
function supprimerFichiers(paires) {
  for (const [sousDossier, nom] of paires) {
    if (!nom) continue;
    try { fs.unlinkSync(path.join(dossierDe(sousDossier), path.basename(nom))); } catch {}
  }
}

/** Taille lisible, au format de l'ancien catalogue : « 2,4 Mo ». */
const tailleLisible = (octets) =>
  Math.max(0.1, octets / 1e6).toFixed(1).replace('.', ',') + ' Mo';

module.exports = {
  sauverBase64, extensionImage, extensionDocument,
  diffuser, supprimerFichiers, tailleLisible
};
