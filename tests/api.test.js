/**
 * Vérification de bout en bout de l'API sur PostgreSQL.
 *
 * Rejoue les parcours réels de la plateforme contre un serveur démarré, et
 * compare les réponses à ce que les pages existantes attendent. Le but n'est
 * pas de couvrir chaque ligne, mais de prouver qu'aucun parcours n'a été
 * cassé par le passage de la base JSON à PostgreSQL.
 *
 *   BASE=http://127.0.0.1:3000 node --test tests/
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const BASE = process.env.BASE || 'http://127.0.0.1:3000';
const ADMIN_MDP = process.env.ADMIN_MDP || 'educa2026';

/** Suffixe unique : les tests sont rejouables sans vider la base. */
const marque = Date.now().toString(36);
const emailTest = `test-${marque}@oasis.test`;

async function appel(chemin, options = {}) {
  const reponse = await fetch(BASE + chemin, {
    ...options,
    headers: {
      ...(options.corps ? { 'Content-Type': 'application/json' } : {}),
      ...(options.jeton ? { Authorization: 'Bearer ' + options.jeton } : {}),
      ...(options.headers || {})
    },
    body: options.corps ? JSON.stringify(options.corps) : undefined
  });
  const type = reponse.headers.get('content-type') || '';
  const corps = type.includes('json') ? await reponse.json() : await reponse.text();
  return { statut: reponse.status, corps, entetes: reponse.headers };
}

/* ---------- Catalogue ---------- */

test('le catalogue répond et ne renvoie que des livres en vente', async () => {
  const { statut, corps } = await appel('/api/livres?boutique=librairie');
  assert.equal(statut, 200);
  assert.ok(Array.isArray(corps) && corps.length > 0, 'catalogue vide');
  assert.ok(corps.every((l) => l.enVente === true));
  // Tri par défaut : les plus vendus d'abord.
  for (let i = 1; i < corps.length; i++)
    assert.ok(corps[i - 1].ventes >= corps[i].ventes, 'tri « populaire » rompu');
});

test('les filtres du catalogue sont appliqués', async () => {
  const { corps: tous } = await appel('/api/livres');
  const categorie = tous[0].categorie;
  const { corps: filtres } = await appel(
    '/api/livres?categorie=' + encodeURIComponent(categorie));
  assert.ok(filtres.length > 0);
  assert.ok(filtres.every((l) => l.categorie === categorie));
});

test('la recherche trouve un livre par son titre, sans tenir compte de la casse', async () => {
  const { corps: tous } = await appel('/api/livres');
  const mot = tous[0].titre.split(' ')[0].toUpperCase();
  const { corps } = await appel('/api/livres?q=' + encodeURIComponent(mot));
  assert.ok(corps.length > 0, `aucun résultat pour « ${mot} »`);
});

test('le tri par prix croissant est respecté', async () => {
  const { corps } = await appel('/api/livres?tri=prix-asc');
  for (let i = 1; i < corps.length; i++)
    assert.ok(corps[i - 1].prix <= corps[i].prix);
});

test('une fiche livre inconnue renvoie 404', async () => {
  const { statut, corps } = await appel('/api/livres/ce-livre-nexiste-pas');
  assert.equal(statut, 404);
  assert.equal(corps.erreur, 'Livre introuvable');
});

test('les catégories arrivent dans leur ordre d’affichage', async () => {
  const { statut, corps } = await appel('/api/categories');
  assert.equal(statut, 200);
  assert.ok(Array.isArray(corps) && corps.length === 8);
  assert.equal(typeof corps[0], 'string');
});

test('la configuration publique annonce la gourde', async () => {
  const { corps } = await appel('/api/config');
  assert.equal(corps.devise, 'HTG');
  assert.equal(typeof corps.montantMin, 'number');
});

/* ---------- Comptes clients ---------- */

let jetonClient;

test('inscription, puis refus d’une seconde inscription au même email', async () => {
  const premier = await appel('/api/compte/inscription', {
    method: 'POST',
    corps: { nom: 'Cliente Test', email: emailTest, motDePasse: 'motdepasse123',
             telephone: '+509 0000 0000', ville: 'Saint-Marc' }
  });
  assert.equal(premier.statut, 201);
  assert.ok(premier.corps.jeton);
  assert.equal(premier.corps.compte.email, emailTest);
  assert.equal(premier.corps.compte.motDePasse, undefined,
    'le mot de passe ne doit jamais sortir de l’API');
  jetonClient = premier.corps.jeton;

  const second = await appel('/api/compte/inscription', {
    method: 'POST',
    corps: { nom: 'Doublon', email: emailTest, motDePasse: 'motdepasse123' }
  });
  assert.equal(second.statut, 409);
});

test('un mot de passe trop court est refusé', async () => {
  const { statut } = await appel('/api/compte/inscription', {
    method: 'POST',
    corps: { nom: 'X', email: `court-${marque}@oasis.test`, motDePasse: 'court' }
  });
  assert.equal(statut, 400);
});

test('la connexion ne révèle pas si l’email existe', async () => {
  const mauvaisMdp = await appel('/api/compte/connexion', {
    method: 'POST', corps: { email: emailTest, motDePasse: 'faux-mot-de-passe' }
  });
  const inconnu = await appel('/api/compte/connexion', {
    method: 'POST', corps: { email: `absent-${marque}@oasis.test`, motDePasse: 'x' }
  });
  assert.equal(mauvaisMdp.statut, 401);
  assert.equal(inconnu.statut, 401);
  assert.equal(mauvaisMdp.corps.erreur, inconnu.corps.erreur,
    'les deux cas doivent donner le même message');
});

test('le profil du client connecté est lisible et modifiable', async () => {
  const lecture = await appel('/api/compte/moi', { jeton: jetonClient });
  assert.equal(lecture.statut, 200);
  assert.equal(lecture.corps.compte.ville, 'Saint-Marc');

  const ecriture = await appel('/api/compte/moi', {
    method: 'PUT', jeton: jetonClient, corps: { ville: 'Gonaïves' }
  });
  assert.equal(ecriture.statut, 200);
  assert.equal(ecriture.corps.compte.ville, 'Gonaïves');
});

test('sans jeton, le profil est refusé', async () => {
  const { statut } = await appel('/api/compte/moi');
  assert.equal(statut, 401);
});

test('les favoris se basculent et se relisent', async () => {
  const { corps: livres } = await appel('/api/livres');
  const id = livres[0].id;

  const ajout = await appel('/api/compte/favoris', {
    method: 'POST', jeton: jetonClient, corps: { id }
  });
  assert.equal(ajout.statut, 200);
  assert.equal(ajout.corps.favori, true);
  assert.ok(ajout.corps.favoris.includes(id));

  const liste = await appel('/api/compte/favoris', { jeton: jetonClient });
  assert.ok(liste.corps.some((l) => l.id === id));

  const retrait = await appel('/api/compte/favoris', {
    method: 'POST', jeton: jetonClient, corps: { id }
  });
  assert.equal(retrait.corps.favori, false);
});

test('mettre en favori un livre inexistant renvoie 404', async () => {
  const { statut } = await appel('/api/compte/favoris', {
    method: 'POST', jeton: jetonClient, corps: { id: 'livre-fantome' }
  });
  assert.equal(statut, 404);
});

/* ---------- Commande et suivi ---------- */

let referenceCommande;

test('une commande simulée est créée, payée et suivie', async () => {
  const { corps: livres } = await appel('/api/livres?boutique=librairie');
  const livre = livres[0];
  const avant = livre.ventes;

  const { statut, corps } = await appel('/api/commandes', {
    method: 'POST',
    corps: {
      email: emailTest, nom: 'Cliente Test', paiement: 'MonCash',
      articles: [{ id: livre.id, quantite: 2 }]
    }
  });
  assert.equal(statut, 201);
  assert.match(corps.id, /^CMD-[0-9A-F]{8}$/);
  assert.equal(corps.paye, true);
  assert.equal(corps.total, livre.prix * 2);
  assert.equal(corps.articles[0].quantite, 2);
  assert.ok(corps.suivi.length >= 4, 'étapes de suivi manquantes');
  assert.ok(corps.suivi[0].date, 'la première étape doit être datée');
  referenceCommande = corps.id;

  const { corps: apres } = await appel('/api/livres/' + livre.id);
  assert.equal(apres.ventes, avant + 2, 'le compteur de ventes n’a pas suivi');
});

test('un code promo inconnu n’applique aucune remise', async () => {
  const { corps: livres } = await appel('/api/livres?boutique=librairie');
  const { corps } = await appel('/api/commandes', {
    method: 'POST',
    corps: { email: emailTest, articles: [{ id: livres[0].id, quantite: 1 }],
             codePromo: 'NEXISTEPAS' }
  });
  assert.equal(corps.remise, 0);
  assert.equal(corps.total, corps.sousTotal);
});

test('un article inconnu fait échouer la commande', async () => {
  const { statut, corps } = await appel('/api/commandes', {
    method: 'POST',
    corps: { email: emailTest, articles: [{ id: 'livre-fantome', quantite: 1 }] }
  });
  assert.equal(statut, 400);
  assert.match(corps.erreur, /Livre inconnu/);
});

test('le suivi public exige la référence ET l’email', async () => {
  const bon = await appel(
    `/api/suivi?ref=${referenceCommande}&email=${encodeURIComponent(emailTest)}`);
  assert.equal(bon.statut, 200);
  assert.equal(bon.corps.id, referenceCommande);
  assert.ok(Array.isArray(bon.corps.suivi));

  const mauvaisEmail = await appel(
    `/api/suivi?ref=${referenceCommande}&email=autre@oasis.test`);
  assert.equal(mauvaisEmail.statut, 404);
});

test('la bibliothèque du client contient sa commande', async () => {
  const { corps } = await appel(
    '/api/commandes?email=' + encodeURIComponent(emailTest));
  assert.ok(corps.some((c) => c.id === referenceCommande));
});

/* ---------- Espace éditeur ---------- */

let jetonAdmin;

test('la connexion éditeur délivre un jeton, un mauvais mot de passe non', async () => {
  const refus = await appel('/api/admin/connexion', {
    method: 'POST', corps: { motDePasse: 'mauvais' }
  });
  assert.equal(refus.statut, 401);

  const ok = await appel('/api/admin/connexion', {
    method: 'POST', corps: { motDePasse: ADMIN_MDP }
  });
  assert.equal(ok.statut, 200);
  jetonAdmin = ok.corps.jeton;
});

test('les routes éditeur sont fermées sans jeton', async () => {
  for (const chemin of ['/api/admin/stats', '/api/admin/commandes',
                        '/api/admin/promos', '/api/admin/messages',
                        '/api/admin/auteurs', '/api/admin/retraits']) {
    const { statut } = await appel(chemin);
    assert.equal(statut, 401, `${chemin} devrait être fermée`);
  }
});

test('le tableau de bord calcule les totaux en base', async () => {
  const { statut, corps } = await appel('/api/admin/stats', { jeton: jetonAdmin });
  assert.equal(statut, 200);
  assert.ok(corps.totalVentes > 0);
  assert.ok(corps.commandes > 0);
  assert.ok(corps.livresVendus > 0);
  assert.ok(Array.isArray(corps.topLivres) && corps.topLivres.length > 0);
  assert.equal(corps.ventes30j.length, 30, '30 jours attendus, trous compris');
  assert.match(corps.ventes30j[0].date, /^\d{4}-\d{2}-\d{2}$/);
});

let idLivrePublie;

test('un livre publié apparaît sur les deux plateformes', async () => {
  const { statut, corps } = await appel('/api/admin/livres', {
    method: 'POST', jeton: jetonAdmin,
    corps: {
      titre: `Livre de contrôle ${marque}`, auteur: `Auteur Contrôle ${marque}`,
      prix: 450, categorie: 'Secondaire', niveau: 'Secondaire',
      matiere: 'Mathématiques', description: 'Publié par le test.',
      motsCles: 'test, contrôle'
    }
  });
  assert.equal(statut, 201);
  assert.equal(corps.enVente, true);      // OASIS Librairie EBook
  assert.equal(corps.editionEduca, true); // OASIS EBook Édition
  assert.deepEqual(corps.motsCles, ['test', 'contrôle']);
  assert.ok(corps.isbn, 'un ISBN de secours doit être attribué');
  idLivrePublie = corps.id;

  const librairie = await appel('/api/livres?boutique=librairie');
  const edition = await appel('/api/livres?boutique=livre');
  assert.ok(librairie.corps.some((l) => l.id === idLivrePublie));
  assert.ok(edition.corps.some((l) => l.id === idLivrePublie));
});

test('un prix sous le minimum de la passerelle est refusé', async () => {
  const { statut } = await appel('/api/admin/livres', {
    method: 'POST', jeton: jetonAdmin,
    corps: { titre: 'Trop bon marché', auteur: 'X', prix: 1 }
  });
  assert.equal(statut, 400);
});

test('un livre se modifie puis se retire', async () => {
  const modif = await appel('/api/admin/livres/' + idLivrePublie, {
    method: 'PUT', jeton: jetonAdmin, corps: { prix: 500, matiere: 'Physique' }
  });
  assert.equal(modif.statut, 200);
  assert.equal(modif.corps.prix, 500);
  assert.equal(modif.corps.matiere, 'Physique');

  const retrait = await appel('/api/admin/livres/' + idLivrePublie, {
    method: 'DELETE', jeton: jetonAdmin
  });
  assert.equal(retrait.statut, 200);
  assert.equal(retrait.corps.ok, true);

  const apres = await appel('/api/livres/' + idLivrePublie);
  assert.equal(apres.statut, 404);
});

test('un livre déjà commandé ne peut pas être supprimé', async () => {
  const { corps: livres } = await appel('/api/livres?boutique=librairie');
  const vendu = livres.find((l) => l.ventes > 0);
  const { statut, corps } = await appel('/api/admin/livres/' + vendu.id, {
    method: 'DELETE', jeton: jetonAdmin
  });
  assert.equal(statut, 409, 'une facture émise ne doit pas perdre sa ligne');
  assert.match(corps.erreur, /commandes déjà passées/);
});

test('les codes promo se créent, se listent et se suppriment', async () => {
  const code = ('TEST' + marque).toUpperCase().slice(0, 12);

  const creation = await appel('/api/admin/promos', {
    method: 'POST', jeton: jetonAdmin, corps: { code, pourcentage: 20 }
  });
  assert.equal(creation.statut, 200);
  assert.equal(creation.corps.pourcentage, 20);

  const liste = await appel('/api/admin/promos', { jeton: jetonAdmin });
  assert.ok(liste.corps.some((p) => p.code === code && p.pourcentage === 20));

  const horsBornes = await appel('/api/admin/promos', {
    method: 'POST', jeton: jetonAdmin, corps: { code: 'TROP', pourcentage: 95 }
  });
  assert.equal(horsBornes.statut, 400);

  const suppression = await appel('/api/admin/promos/' + code, {
    method: 'DELETE', jeton: jetonAdmin
  });
  assert.equal(suppression.statut, 200);
});

test('un code promo appliqué réduit bien le total', async () => {
  const code = ('REMISE' + marque).toUpperCase().slice(0, 12);
  await appel('/api/admin/promos', {
    method: 'POST', jeton: jetonAdmin, corps: { code, pourcentage: 10 }
  });
  const { corps: livres } = await appel('/api/livres?boutique=librairie');
  const livre = livres[0];

  const { corps } = await appel('/api/commandes', {
    method: 'POST',
    corps: { email: emailTest, articles: [{ id: livre.id, quantite: 1 }], codePromo: code }
  });
  assert.equal(corps.sousTotal, livre.prix);
  assert.equal(corps.remise, Math.round(livre.prix * 0.1));
  assert.equal(corps.total, Math.round(livre.prix - livre.prix * 0.1));

  await appel('/api/admin/promos/' + code, { method: 'DELETE', jeton: jetonAdmin });
});

/* ---------- Profils d'auteurs ---------- */

test('parcours complet : compte → liaison par l’éditeur → fiche → page publique', async () => {
  const { corps: livres } = await appel('/api/livres?boutique=livre');
  const nomAuteur = livres[0].auteur;
  const emailAuteur = `auteur-${marque}@oasis.test`;

  // 1. L'auteur crée un compte client ordinaire : pas encore d'espace auteur.
  const inscription = await appel('/api/compte/inscription', {
    method: 'POST',
    corps: { nom: nomAuteur, email: emailAuteur, motDePasse: 'motdepasse123' }
  });
  assert.equal(inscription.statut, 201);
  const jetonAuteur = inscription.corps.jeton;

  const avant = await appel('/api/compte/auteur', { jeton: jetonAuteur });
  assert.equal(avant.corps.auteur, null);

  // 2. L'éditeur relie le compte au nom au catalogue.
  const liaison = await appel('/api/admin/auteurs/lier', {
    method: 'POST', jeton: jetonAdmin,
    corps: { email: emailAuteur, auteur: nomAuteur }
  });
  assert.equal(liaison.statut, 200);
  assert.equal(liaison.corps.auteur, nomAuteur);

  // 3. L'espace auteur apparaît, et l'auteur remplit sa fiche.
  const apres = await appel('/api/compte/auteur', { jeton: jetonAuteur });
  assert.equal(apres.corps.auteur, nomAuteur);
  assert.ok(apres.corps.livres > 0);

  const fiche = await appel('/api/compte/auteur', {
    method: 'PUT', jeton: jetonAuteur,
    corps: {
      titreProfessionnel: 'Professeur de mathématiques',
      biographie: 'Enseigne depuis quinze ans au Lycée de Saint-Marc.',
      ville: 'Saint-Marc',
      disponiblePour: ['Ateliers d’écriture', 'Interventions scolaires']
    }
  });
  assert.equal(fiche.statut, 200);
  assert.equal(fiche.corps.profil.ville, 'Saint-Marc');
  assert.deepEqual(fiche.corps.profil.disponiblePour,
    ['Ateliers d’écriture', 'Interventions scolaires']);

  // 4. La fiche est visible du public, avec les ouvrages de l'auteur.
  const publique = await appel('/api/auteurs/' + encodeURIComponent(nomAuteur));
  assert.equal(publique.statut, 200);
  assert.equal(publique.corps.profil.titreProfessionnel, 'Professeur de mathématiques');
  assert.ok(publique.corps.livres.length > 0);

  // 5. L'annuaire le liste, et la vue éditeur voit la liaison.
  const annuaire = await appel('/api/auteurs');
  assert.ok(annuaire.corps.some((a) => a.nom === nomAuteur && a.profil));

  const vueEditeur = await appel('/api/admin/auteurs', { jeton: jetonAdmin });
  const ligne = vueEditeur.corps.find((a) => a.nom === nomAuteur);
  assert.equal(ligne.email, emailAuteur);
  assert.equal(ligne.profilRempli, true);
});

test('relier un email sans compte renvoie une erreur explicite', async () => {
  const { corps: livres } = await appel('/api/livres?boutique=livre');
  const { statut, corps } = await appel('/api/admin/auteurs/lier', {
    method: 'POST', jeton: jetonAdmin,
    corps: { email: `jamais-inscrit-${marque}@oasis.test`, auteur: livres[0].auteur }
  });
  assert.equal(statut, 404);
  assert.match(corps.erreur, /doit d'abord créer son compte/);
});

test('un auteur inconnu du catalogue renvoie 404', async () => {
  const { statut } = await appel('/api/auteurs/' + encodeURIComponent('Personne Inconnue'));
  assert.equal(statut, 404);
});

/* ---------- Soumissions ---------- */

test('un manuscrit est reçu avec son profil et son projet', async () => {
  const { statut, corps } = await appel('/api/manuscrits', {
    method: 'POST',
    corps: {
      nom: 'Auteur Candidat', email: `candidat-${marque}@oasis.test`,
      titre: 'Mon premier manuscrit', genre: 'Essai',
      resume: 'Un essai sur la lecture en Haïti.',
      telephone: '+509 1111 1111', villePays: 'Jacmel, Haïti',
      profession: 'Enseignant', biographie: 'Vingt ans de classe.',
      publicationsAnterieures: 'Une', detailsPublications: 'Un recueil en 2019',
      publicCible: 'Enseignants du secondaire', nbPages: '180',
      etatManuscrit: 'Terminé', motivation: 'Faire lire les jeunes.'
    }
  });
  assert.equal(statut, 201);
  assert.match(corps.id, /^MAN-[0-9A-F]{6}$/);
  // La forme imbriquée attendue par les pages d'administration est conservée.
  assert.equal(corps.profil.profession, 'Enseignant');
  assert.equal(corps.projet.nbPages, '180');

  const vue = await appel('/api/admin/manuscrits', { jeton: jetonAdmin });
  assert.ok(vue.corps.some((m) => m.id === corps.id));
});

test('un manuscrit sans titre est refusé', async () => {
  const { statut } = await appel('/api/manuscrits', {
    method: 'POST', corps: { nom: 'X', email: 'x@oasis.test' }
  });
  assert.equal(statut, 400);
});

test('le formulaire de contact enregistre un message', async () => {
  const { statut, corps } = await appel('/api/messages', {
    method: 'POST',
    corps: { nom: 'Visiteur', email: `visiteur-${marque}@oasis.test`,
             sujet: 'Question', message: 'Bonjour, une question sur un manuel.' }
  });
  assert.equal(statut, 201);
  assert.match(corps.id, /^MSG-[0-9A-F]{6}$/);

  const boite = await appel('/api/admin/messages', { jeton: jetonAdmin });
  assert.ok(boite.corps.some((m) => m.id === corps.id));
});

test('un message avec un email invalide est refusé', async () => {
  const { statut } = await appel('/api/messages', {
    method: 'POST', corps: { nom: 'X', email: 'pas-un-email', message: 'Bonjour' }
  });
  assert.equal(statut, 400);
});

test('l’infolettre accepte deux fois la même adresse sans erreur', async () => {
  const email = `info-${marque}@oasis.test`;
  const un = await appel('/api/newsletter', { method: 'POST', corps: { email } });
  const deux = await appel('/api/newsletter', { method: 'POST', corps: { email } });
  assert.equal(un.statut, 200);
  assert.equal(deux.statut, 200);
});

/* ---------- Fichiers et partage ---------- */

test('le téléchargement est refusé sans achat', async () => {
  const { corps: livres } = await appel('/api/livres');
  const { statut } = await appel(
    `/api/telecharger/${livres[0].id}?email=inconnu-${marque}@oasis.test`);
  assert.ok([403, 404].includes(statut), 'un non-acheteur ne doit pas télécharger');
});

test('une fiche livre partagée porte ses balises Open Graph', async () => {
  const { corps: livres } = await appel('/api/livres?boutique=librairie');
  const livre = livres[0];
  const reponse = await fetch(`${BASE}/librairie/produit.html?id=${livre.id}`);
  const html = await reponse.text();
  assert.match(html, /property="og:title"/);
  assert.match(html, /property="product:price:currency" content="HTG"/);
  assert.ok(html.includes(`content="${livre.prix}"`), 'le prix doit figurer');
});

/* ---------- Routes inconnues ---------- */

test('une route API inconnue renvoie 404 en JSON', async () => {
  const { statut, corps } = await appel('/api/nexiste-pas');
  assert.equal(statut, 404);
  assert.equal(corps.erreur, 'Route API inconnue');
});

test('la déconnexion invalide le jeton client', async () => {
  await appel('/api/compte/deconnexion', { method: 'POST', jeton: jetonClient });
  const { statut } = await appel('/api/compte/moi', { jeton: jetonClient });
  assert.equal(statut, 401);
});
