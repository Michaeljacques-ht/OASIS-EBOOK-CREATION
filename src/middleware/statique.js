/**
 * Service des fichiers statiques de public/.
 *
 * Les fiches livre sont enrichies à la volée avec les balises Open Graph,
 * sans quoi un lien partagé sur WhatsApp ou Facebook n'affiche ni titre,
 * ni couverture, ni prix.
 */

const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { TYPES_MIME } = require('../config/constantes');
const { baliserPourPartage } = require('../utils/partage');
const livreRepo = require('../repositories/livre.repository');

const PAGE_404 = '<h1>404 — Page introuvable</h1>' +
  '<p><a href="/librairie/">Retour à OASIS Librairie EBook</a></p>';

async function servir(res, chemin, url) {
  // Sécurité : ne jamais sortir de public/, quelle que soit l'URL demandée.
  const resolu = path.normalize(path.join(env.PUBLIC, chemin));
  if (!resolu.startsWith(env.PUBLIC)) {
    res.writeHead(403);
    return res.end('Accès refusé');
  }

  let fichier = resolu;
  if (fs.existsSync(fichier) && fs.statSync(fichier).isDirectory())
    fichier = path.join(fichier, 'index.html');

  if (!fs.existsSync(fichier)) {
    res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(PAGE_404);
  }

  const ext = path.extname(fichier).toLowerCase();

  // Fiche livre : on enrichit le HTML pour que le lien partagé ait un aperçu.
  const idLivre = url && url.searchParams.get('id');
  if (ext === '.html' && idLivre && /(produit|livre)\.html$/.test(fichier)) {
    try {
      const livre = await livreRepo.parId(idLivre);
      if (livre) {
        const corps = baliserPourPartage(fs.readFileSync(fichier, 'utf8'), livre, url);
        res.writeHead(200, { 'Content-Type': TYPES_MIME[ext] });
        return res.end(corps);
      }
    } catch {
      // En cas de souci (base indisponible), on sert la page telle quelle
      // plutôt que de renvoyer une erreur au visiteur.
    }
  }

  res.writeHead(200, {
    'Content-Type': TYPES_MIME[ext] || 'application/octet-stream',
    // Les pages HTML ne sont pas mises en cache : une correction doit être
    // visible tout de suite. Le reste (CSS, images, polices) l'est une heure.
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600'
  });
  fs.createReadStream(fichier).pipe(res);
}

module.exports = { servir };
