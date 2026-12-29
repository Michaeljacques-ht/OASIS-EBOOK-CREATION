#!/usr/bin/env node
/**
 * Reprise des données : data/db.json  →  PostgreSQL
 * ------------------------------------------------
 * À lancer UNE FOIS, lors du passage à PostgreSQL, pour que la mise en
 * production ne reparte pas d'un catalogue vide et que les clients
 * retrouvent leurs commandes et leurs comptes.
 *
 *   node scripts/migrer-json-vers-postgres.js [chemin/db.json]
 *
 * Le script est rejouable : chaque enregistrement est inséré s'il n'existe
 * pas, ignoré sinon. Il ne supprime jamais rien.
 *
 * ⚠️ Les mots de passe sont repris tels quels : ce sont déjà des empreintes
 *    scrypt « sel:empreinte », jamais des mots de passe en clair. Les clients
 *    n'ont donc pas à refaire de mot de passe.
 */

const fs = require('fs');
const path = require('path');

require('../src/config/env');
const { prisma, fermer } = require('../src/config/base');

const RACINE = path.resolve(__dirname, '..');
const bilan = { ajoutes: {}, ignores: {}, erreurs: [] };

const compter = (table, cle) => {
  bilan[cle][table] = (bilan[cle][table] || 0) + 1;
};

/** Insère si absent ; sinon laisse l'existant intact. */
async function inserer(table, nom, action) {
  try {
    await action();
    compter(nom, 'ajoutes');
  } catch (e) {
    if (e.code === 'P2002') return compter(nom, 'ignores'); // déjà présent
    // Première ligne non vide du message : les erreurs Prisma commencent par
    // des sauts de ligne, et « split('\n')[0] » donnait une erreur vide.
    const detail = e.message.split('\n').map((l) => l.trim()).find(Boolean) || e.code;
    bilan.erreurs.push(`${nom} : ${detail}`);
  }
}

const dateOu = (v, defaut = new Date()) => {
  if (!v) return defaut;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? defaut : d;
};

async function migrer(fichier) {
  if (!fs.existsSync(fichier)) {
    console.error(`✗ Fichier introuvable : ${fichier}`);
    process.exit(1);
  }

  // Vérifier la base AVANT de commencer : sans ce contrôle, une base
  // injoignable produisait une erreur par enregistrement — des dizaines de
  // lignes illisibles au lieu d'une cause claire.
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (e) {
    console.error('\n✗ Base PostgreSQL injoignable.');
    console.error('  Vérifiez que le service tourne et que DATABASE_URL est');
    console.error('  correcte dans .env (ou /etc/oasis-ebook.env sur le VPS).');
    console.error(`  Détail : ${e.message.split('\n').find((l) => l.trim()) || e.code}\n`);
    process.exit(1);
  }

  const db = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  console.log(`Lecture de ${path.relative(RACINE, fichier)}\n`);

  /* 1. Catégories — l'ordre du tableau est l'ordre d'affichage des onglets. */
  const categories = Array.isArray(db.categories) ? db.categories : [];
  for (const [i, nom] of categories.entries()) {
    await inserer('categorie', 'categories', () =>
      prisma.categorie.create({ data: { nom: String(nom), ordre: i } }));
  }

  /* 2. Codes promo — le taux reste une fraction (0.15 = 15 %). */
  for (const [code, taux] of Object.entries(db.codesPromo || {})) {
    await inserer('code_promo', 'codesPromo', () =>
      prisma.codePromo.create({ data: { code, taux: Number(taux) } }));
  }

  /* 3. Livres. */
  for (const l of db.livres || []) {
    await inserer('livre', 'livres', () => prisma.livre.create({
      data: {
        id: l.id,
        titre: l.titre,
        auteur: l.auteur,
        prix: Math.round(Number(l.prix) || 0),
        categorie: l.categorie || 'Secondaire',
        niveau: l.niveau || 'Secondaire',
        matiere: l.matiere || 'Général',
        note: Number(l.note) || 0,
        avis: parseInt(l.avis, 10) || 0,
        ventes: parseInt(l.ventes, 10) || 0,
        pages: parseInt(l.pages, 10) || 200,
        taille: l.taille || '',
        langue: l.langue || 'Français',
        format: l.format || 'PDF',
        isbn: l.isbn || '',
        couleur: l.couleur || '#0B1B3A',
        couleur2: l.couleur2 || '#F5B32E',
        nouveaute: l.nouveaute !== false,
        enVente: l.enVente !== false,
        editionEduca: l.editionEduca !== false,
        description: l.description || '',
        motsCles: Array.isArray(l.motsCles) ? l.motsCles : [],
        extrait: l.extrait || '',
        couvertureFichier: l.couvertureFichier || null,
        couvertureUrl: l.couvertureUrl || null,
        documentFichier: l.documentFichier || null,
        documentDisponible: !!l.documentDisponible
      }
    }));
  }

  /* 4. Fiches d'auteurs — avant les comptes, qui pointent dessus. */
  for (const [nom, p] of Object.entries(db.auteurs || {})) {
    await inserer('auteur_profil', 'auteurs', () => prisma.auteurProfil.create({
      data: {
        nom,
        titreProfessionnel: p.titreProfessionnel || '',
        biographie: p.biographie || '',
        ville: p.ville || '',
        formation: p.formation || '',
        siteWeb: p.siteWeb || '',
        facebook: p.facebook || '',
        linkedin: p.linkedin || '',
        emailPublic: p.emailPublic || '',
        disponiblePour: Array.isArray(p.disponiblePour) ? p.disponiblePour : [],
        photoFichier: p.photoFichier || null,
        photoUrl: p.photoUrl || null
      }
    }));
  }

  /* 5. Comptes clients. Un compte relié à un auteur sans fiche : on crée la
        fiche vide, sinon la clé étrangère refuse la liaison. */
  for (const c of db.comptes || []) {
    if (c.auteurLie) {
      await prisma.auteurProfil.upsert({
        where: { nom: c.auteurLie }, update: {}, create: { nom: c.auteurLie }
      }).catch(() => {});
    }
    await inserer('compte', 'comptes', () => prisma.compte.create({
      data: {
        email: String(c.email).toLowerCase(),
        nom: c.nom || '',
        motDePasse: c.motDePasse, // empreinte scrypt, reprise telle quelle
        telephone: c.telephone || '',
        ville: c.ville || '',
        inscrit: dateOu(c.inscrit),
        auteurLie: c.auteurLie || null
      }
    }));
  }

  /* 6. Favoris — l'ancien tableau dans le compte devient une table de liaison.
        Un favori pointant vers un livre supprimé est simplement écarté. */
  const identifiantsLivres = new Set((db.livres || []).map((l) => l.id));
  for (const c of db.comptes || []) {
    for (const livreId of c.favoris || []) {
      if (!identifiantsLivres.has(livreId)) {
        compter('favori', 'ignores');
        continue;
      }
      await inserer('favori', 'favoris', () => prisma.favori.create({
        data: { email: String(c.email).toLowerCase(), livreId }
      }));
    }
  }

  /* 7. Sessions encore valides — les clients connectés le restent. */
  for (const s of db.sessions || []) {
    if (dateOu(s.expire, new Date(0)).getTime() < Date.now()) {
      compter('session', 'ignores');
      continue;
    }
    await inserer('session', 'sessions', () => prisma.session.create({
      data: {
        jeton: s.jeton,
        email: String(s.email).toLowerCase(),
        cree: dateOu(s.cree),
        expire: dateOu(s.expire)
      }
    }));
  }

  /* 8. Commandes, avec leurs lignes et leurs étapes de suivi. */
  for (const cmd of db.commandes || []) {
    const lignes = (cmd.articles || [])
      .filter((a) => identifiantsLivres.has(a.id))
      .map((a) => ({
        livreId: a.id,
        titre: a.titre,
        prix: Math.round(Number(a.prix) || 0),
        quantite: parseInt(a.quantite, 10) || 1
      }));
    if (lignes.length !== (cmd.articles || []).length)
      bilan.erreurs.push(
        `commande ${cmd.id} : ${(cmd.articles || []).length - lignes.length} ` +
        'ligne(s) écartée(s), le livre n’est plus au catalogue');

    const etapes = (cmd.suivi || []).map((e, i) => ({
      ordre: i,
      libelle: e.libelle,
      date: e.date ? dateOu(e.date) : null
    }));

    await inserer('commande', 'commandes', () => prisma.commande.create({
      data: {
        id: cmd.id,
        date: dateOu(cmd.date),
        email: String(cmd.email).toLowerCase(),
        nom: cmd.nom || '',
        sousTotal: Math.round(Number(cmd.sousTotal) || 0),
        remise: Math.round(Number(cmd.remise) || 0),
        total: Math.round(Number(cmd.total) || 0),
        paiement: cmd.paiement || 'MonCash',
        paye: cmd.paye !== false,
        statut: cmd.statut || 'terminée',
        modePaiement: cmd.modePaiement || null,
        methodePasserelle: cmd.methodePasserelle || null,
        transactionId: cmd.transactionId || null,
        dateTransaction: cmd.dateTransaction || null,
        articles: { create: lignes },
        suivi: { create: etapes }
      }
    }));
  }

  /* 9. Manuscrits — les deux sous-objets deviennent de vraies colonnes. */
  for (const m of db.manuscrits || []) {
    const p = m.profil || {};
    const pr = m.projet || {};
    await inserer('manuscrit', 'manuscrits', () => prisma.manuscrit.create({
      data: {
        id: m.id,
        date: dateOu(m.date),
        nom: m.nom || '', email: String(m.email || '').toLowerCase(),
        titre: m.titre || '', genre: m.genre || '',
        resume: m.resume || '', statut: m.statut || 'reçu',
        telephone: p.telephone || '',
        villePays: p.villePays || '',
        profession: p.profession || '',
        biographie: p.biographie || '',
        publicationsAnterieures: p.publicationsAnterieures || 'Aucune',
        detailsPublications: p.detailsPublications || '',
        siteOuReseaux: p.siteOuReseaux || '',
        publicCible: pr.publicCible || '',
        nbPages: String(pr.nbPages || ''),
        etatManuscrit: pr.etatManuscrit || 'Terminé',
        motivation: pr.motivation || '',
        fichierDocument: m.fichierDocument || null,
        documentNomOriginal: m.documentNomOriginal || null,
        fichierCouverture: m.fichierCouverture || null
      }
    }));
  }

  /* 10. Messages de contact. */
  for (const m of db.messages || []) {
    await inserer('message', 'messages', () => prisma.message.create({
      data: {
        id: m.id, date: dateOu(m.date),
        nom: m.nom || '', email: String(m.email || '').toLowerCase(),
        telephone: m.telephone || '', sujet: m.sujet || 'Autre',
        message: m.message || '', statut: m.statut || 'nouveau'
      }
    }));
  }

  /* 11. Infolettre — l'ancienne base ne stockait que l'adresse. */
  for (const email of db.newsletter || []) {
    await inserer('newsletter', 'newsletter', () => prisma.newsletter.create({
      data: { email: String(email).toLowerCase() }
    }));
  }

  /* 12. Journal des retraits. */
  for (const r of db.retraits || []) {
    await inserer('retrait', 'retraits', () => prisma.retrait.create({
      data: {
        reference: r.reference,
        montant: Number(r.montant) || 0,
        methode: r.methode || '',
        destinataire: String(r.destinataire || ''),
        date: dateOu(r.date),
        succes: !!r.succes,
        statut: r.statut || (r.succes ? 'réussi' : 'échec'),
        transactionId: r.transactionId || null,
        frais: r.frais === null || r.frais === undefined ? null : Number(r.frais),
        soldeApres: r.soldeApres === null || r.soldeApres === undefined
          ? null : Number(r.soldeApres),
        message: r.message || '',
        codeErreur: r.codeErreur || null,
        etape: r.etape || null
      }
    }));
  }
}

function afficherBilan() {
  const tables = [...new Set([
    ...Object.keys(bilan.ajoutes), ...Object.keys(bilan.ignores)
  ])].sort();

  console.log('┌──────────────────┬──────────┬─────────────┐');
  console.log('│ Collection       │  Ajoutés │  Déjà là /  │');
  console.log('│                  │          │   écartés   │');
  console.log('├──────────────────┼──────────┼─────────────┤');
  for (const t of tables) {
    console.log(`│ ${t.padEnd(16)} │ ${String(bilan.ajoutes[t] || 0).padStart(8)} │ ` +
                `${String(bilan.ignores[t] || 0).padStart(11)} │`);
  }
  console.log('└──────────────────┴──────────┴─────────────┘');

  if (bilan.erreurs.length) {
    console.log('\n⚠️  À vérifier :');
    for (const e of bilan.erreurs) console.log('  — ' + e);
  }
  console.log('');
}

(async () => {
  const fichier = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.join(RACINE, 'data', 'db.json');
  try {
    await migrer(fichier);
    afficherBilan();
    console.log('✓ Reprise terminée. Les fichiers de data/fichiers/ sont');
    console.log('  référencés par la base : ne les supprimez pas.\n');
  } catch (e) {
    console.error('\n✗ Échec de la reprise :', e.message);
    process.exitCode = 1;
  } finally {
    await fermer();
  }
})();
