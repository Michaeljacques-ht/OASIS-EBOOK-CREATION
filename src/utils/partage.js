/**
 * Partage social : balises Open Graph injectées dans les fiches livre.
 *
 * Facebook, WhatsApp et consorts lisent le HTML brut, sans exécuter le
 * JavaScript. Sans ces balises, un lien partagé n'affiche ni titre, ni
 * couverture, ni prix — les pages sont donc enrichies à la volée, côté serveur.
 */

const echapperHTML = (s) => String(s || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function baliserPourPartage(html, livre, url) {
  const origine = `${url.protocol}//${url.host}`;
  const image = livre.couvertureUrl
    ? origine + livre.couvertureUrl
    : origine + '/images/banniere-librairie.jpg';
  const titre = `${livre.titre} — ${livre.auteur}`;
  const resume = (livre.description || `${livre.titre}, par ${livre.auteur}.`).slice(0, 180);
  const lien = origine + url.pathname + url.search;

  const balises = `
  <meta property="og:type" content="book">
  <meta property="og:site_name" content="OASIS Librairie EBook">
  <meta property="og:title" content="${echapperHTML(titre)}">
  <meta property="og:description" content="${echapperHTML(resume)}">
  <meta property="og:image" content="${echapperHTML(image)}">
  <meta property="og:url" content="${echapperHTML(lien)}">
  <meta property="og:locale" content="fr_FR">
  <meta property="book:author" content="${echapperHTML(livre.auteur)}">
  <meta property="product:price:amount" content="${livre.prix}">
  <meta property="product:price:currency" content="HTG">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${echapperHTML(titre)}">
  <meta name="twitter:description" content="${echapperHTML(resume)}">
  <meta name="twitter:image" content="${echapperHTML(image)}">
  <meta name="description" content="${echapperHTML(resume)}">
`;

  return html
    .replace('</head>', balises + '</head>')
    .replace(/<title>[^<]*<\/title>/, `<title>${echapperHTML(titre)} — OASIS</title>`);
}

module.exports = { echapperHTML, baliserPourPartage };
