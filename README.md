# OASIS EBook Création — Librairie & Maison d'édition

Deux plateformes intégrées, servies par **un seul serveur Node.js adossé à
PostgreSQL** :

| Plateforme | Rôle | URL |
|---|---|---|
| **OASIS Librairie EBook** | Boutique en ligne — vente de livres et manuels scolaires | `/librairie/` |
| **OASIS EBook Édition** | Maison d'édition — vitrine, extraits, soumission de manuscrits | `/livre/` |

Toute la plateforme fonctionne en **gourdes (HTG)**, devise unique.

## ⭐ L'intégration clé

Sur OASIS EBook Édition, chaque fiche propose **« Lire un extrait »**
gratuitement. Lorsqu'un visiteur clique sur **« Acheter ce livre sur OASIS
Librairie EBook »**, il est redirigé vers :

```
/librairie/produit.html?id=<livre>&ajouter=1
```

Le paramètre `ajouter=1` **ajoute automatiquement le livre au panier** de la
librairie, où le paiement s'effectue. Le badge du panier est partagé entre les
deux sites (même `localStorage`).

Côté serveur, un livre **publié une seule fois** apparaît sur les deux
plateformes : `enVente` le montre dans la librairie, `editionEduca` dans la
maison d'édition.

---

## Architecture

Le projet suit le référentiel technique d'EDUCA Systems : découpage en
couches, chaîne **route → controller → service → repository → base**. Seule
la couche `repositories/` touche PostgreSQL ; ni un contrôleur ni un service
n'écrit de requête.

```
oasis-ebook-creation/
├── server.js                      # point d'entrée (démarre src/serveur.js)
├── prisma/
│   ├── schema.prisma              # 14 tables
│   └── migrations/                # versionnées, rejouables
├── src/
│   ├── serveur.js                 # serveur HTTP, démarrage et arrêt propres
│   ├── config/                    # env, connexion base, constantes
│   ├── routes/                    # table de routage déclarative
│   ├── controllers/               # lecture de la requête, réponse
│   ├── services/                  # logique métier
│   ├── repositories/              # ← seule couche en contact avec la base
│   ├── models/                    # vues publiques (ce que l'API a le droit de renvoyer)
│   ├── middleware/                # authentification, erreurs, fichiers statiques
│   ├── validators/                # validation des entrées
│   ├── events/                    # événements internes
│   ├── types/                     # types partagés (JSDoc)
│   └── utils/                     # HTTP, sécurité, fichiers, partage social
├── scripts/
│   ├── migrer-json-vers-postgres.js   # reprise depuis l'ancienne base JSON
│   └── semer.js                       # catalogue de départ
├── deploiement/                   # systemd, Nginx, sauvegarde
├── tests/                         # vérification de bout en bout (40 tests)
├── data/
│   ├── db-initial.json            # catalogue de référence (versionné)
│   └── fichiers/                  # couvertures, documents, portraits (jamais versionné)
└── public/
    ├── librairie/                 # 14 pages
    └── livre/                     # 9 pages
```

**Pile** : Node.js ≥ 20, PostgreSQL 16, Prisma. Le front reste en HTML, CSS et
JavaScript natifs — il passera à Next.js dans un second temps, sans toucher à
l'API.

### La base

14 tables. Les identifiants métier existants restent les clés primaires
(`algebre-9e`, `CMD-A1B2C3D4`, l'email d'un compte, le nom d'un auteur) : les
liens déjà partagés et les références de commande communiquées aux clients
continuent de fonctionner.

Pas de `school_id` ni d'`academic_year_id` : contrairement aux plateformes de
gestion scolaire de l'écosystème, une librairie n'a pas de cloisonnement par
établissement ni par année académique.

| Table | Contenu |
|---|---|
| `livre` | catalogue, visible sur l'une ou l'autre plateforme |
| `categorie`, `code_promo` | référentiels du catalogue |
| `commande`, `ligne_commande`, `etape_suivi` | commandes, articles figés au prix d'achat, suivi |
| `compte`, `session`, `favori` | clients, jetons persistants, favoris |
| `auteur_profil` | fiches publiques remplies par les auteurs |
| `manuscrit`, `message`, `newsletter` | soumissions reçues |
| `retrait` | journal des retraits marchands, échecs compris |

---

## Démarrage en local

```bash
# 1. PostgreSQL
createdb oasis_ebook

# 2. Configuration
cp .env.exemple .env          # renseignez DATABASE_URL

# 3. Dépendances, tables, catalogue
npm install
npm run migration:appliquer
npm run base:semer

# 4. Démarrage
npm start                     # ou demarrer.bat sous Windows
```

Sous Windows, les commandes sont identiques dans PowerShell. Si le port 3000
est déjà pris : `$env:PORT=8080; npm start`.

### Les commandes utiles

| Commande | Effet |
|---|---|
| `npm start` | démarre le serveur |
| `npm run dev` | démarre avec rechargement automatique |
| `npm test` | rejoue les 40 vérifications de bout en bout |
| `npm run migration:creer` | crée une migration après modification du schéma |
| `npm run migration:appliquer` | applique les migrations (production) |
| `npm run base:semer` | injecte le catalogue de référence |
| `npm run base:reprendre` | reprend un ancien `data/db.json` |
| `npm run base:console` | ouvre Prisma Studio pour inspecter la base |

### Reprise depuis l'ancienne version JSON

```bash
npm run base:reprendre -- chemin/vers/db.json
```

Le script affiche ce qu'il a repris, collection par collection. Il est
rejouable, n'écrase rien et n'efface rien. Les mots de passe des clients sont
repris tels quels — ce sont déjà des empreintes scrypt — donc personne n'a à
refaire son mot de passe.

---

## Passerelle de paiement PLOP PLOP

Paiements MonCash / NatCash / Kashpaw et retraits marchands signés en
HMAC-SHA256. Il ne reste qu'à fournir vos clés :

1. Copiez `.env.exemple` sous le nom `.env`
2. Renseignez `PLOP_CLIENT_ID` et `PLOP_CLIENT_SECRET` (tableau de bord
   marchand PLOP PLOP, section API — ce ne sont **pas** vos identifiants de
   connexion au portail)
3. Vérifiez : `node tester-passerelle.js` — aucune transaction n'est créée

Sans clés, la plateforme reste en mode démonstration : le catalogue, les
comptes et les commandes fonctionnent, les paiements sont simulés.

---

## API

Toutes les routes renvoient du JSON. 🔒 = session éditeur requise.

### Catalogue

| Méthode | Route | Description |
|---|---|---|
| GET | `/api/livres?boutique=librairie\|livre&categorie=&niveau=&matiere=&nouveaute=1&q=&tri=` | catalogue filtré et trié |
| GET | `/api/livres/:id` | fiche d'un livre |
| GET | `/api/categories` | catégories, dans l'ordre d'affichage |
| GET | `/api/config` | devise, montant minimum, état de la passerelle |
| GET | `/api/sante` | état du service et de la base (supervision) |

### Commandes et paiement

| Méthode | Route | Description |
|---|---|---|
| POST | `/api/commandes` | commande en paiement simulé |
| GET | `/api/commandes?email=` | bibliothèque d'un acheteur |
| GET | `/api/suivi?ref=&email=` | suivi public d'une commande |
| GET | `/api/paiement/config` | méthodes de paiement disponibles |
| POST | `/api/paiement/initier` | commande + transaction PLOP PLOP |
| GET | `/api/paiement/verifier?ref=` | interroge la passerelle et confirme |

### Comptes clients

| Méthode | Route | Description |
|---|---|---|
| POST | `/api/compte/inscription` | `{nom, email, motDePasse, telephone, ville}` |
| POST | `/api/compte/connexion` | `{email, motDePasse}` → jeton |
| POST | `/api/compte/deconnexion` | révoque le jeton |
| GET / PUT | `/api/compte/moi` | profil du client connecté |
| GET / POST | `/api/compte/favoris` | lire / basculer un favori |
| GET / PUT | `/api/compte/auteur` | espace auteur, si le compte est relié |

### Auteurs, soumissions, fichiers

| Méthode | Route | Description |
|---|---|---|
| GET | `/api/auteurs` | annuaire avec titres et fiches |
| GET | `/api/auteurs/:nom` | fiche publique d'un auteur |
| GET | `/api/auteurs-photo/:fichier` | portrait |
| POST | `/api/manuscrits` | soumission d'auteur, document et couverture compris |
| POST | `/api/messages` | formulaire de contact |
| POST | `/api/newsletter` | inscription à l'infolettre |
| GET | `/api/couvertures/:id` | couverture d'un livre |
| GET | `/api/telecharger/:id` | document complet, réservé aux acheteurs |

### Espace éditeur 🔒

| Méthode | Route | Description |
|---|---|---|
| POST | `/api/admin/connexion` | `{motDePasse}` → jeton |
| POST / PUT / DELETE | `/api/admin/livres[/:id]` | publier, modifier, retirer |
| GET | `/api/admin/commandes` | 50 dernières commandes |
| PUT | `/api/admin/commandes/:id/avancer` | valider la prochaine étape de suivi |
| GET / POST | `/api/admin/auteurs[/lier]` | liaisons compte ↔ nom d'auteur |
| GET / POST / DELETE | `/api/admin/promos[/:code]` | codes promo |
| POST / GET | `/api/admin/retrait[s]` | retrait marchand et historique |
| GET | `/api/admin/messages`, `/api/admin/manuscrits` | boîte de réception |
| GET | `/api/admin/stats` | ventes, top titres, 30 derniers jours |

---

## Les profils d'auteurs

Le parcours, en quatre temps :

1. L'auteur crée un **compte client ordinaire** sur la librairie.
2. L'éditeur **relie ce compte** à son nom au catalogue, depuis l'espace
   éditeur.
3. Un **espace auteur** apparaît dans son compte : portrait, titre
   professionnel, biographie, formation, ville, disponibilités et liens. Il
   remplit et publie lui-même.
4. Les lecteurs consultent la fiche sur `auteur.html`, depuis l'annuaire ou
   depuis chaque fiche livre.

Tant que l'auteur n'a pas rempli sa fiche, rien n'apparaît côté public.

---

## Déploiement

Voir **[DEPLOIEMENT-OVH.md](DEPLOIEMENT-OVH.md)** : VPS OVHcloud, PostgreSQL,
systemd, Nginx, HTTPS Let's Encrypt, sauvegardes et mises à jour.

Les fichiers prêts à copier sont dans `deploiement/`.

---

## Note de sécurité

Deux points connus, à traiter :

1. **`/api/telecharger/:id` accepte encore `?email=`.** Un acheteur identifié
   par sa seule adresse électronique, c'est une protection qui n'en est pas :
   qui connaît l'adresse d'un client peut récupérer son livre. La route
   accepte désormais aussi le jeton de session, qui est le chemin sûr ; il
   reste à faire basculer la page « Ma bibliothèque » dessus, puis à retirer
   le paramètre.

2. **PDF.js et les polices viennent de CDN externes.** Tant que c'est le cas,
   aucune politique de sécurité de contenu stricte n'est possible. Les
   rapatrier sur le serveur réglerait la question.

Ce qui est déjà en place : mots de passe hachés en scrypt avec un sel propre à
chaque compte et comparaison en temps constant ; jetons de session en base
avec expiration ; fichiers téléversés stockés hors de `public/` et servis
uniquement après contrôle ; messages de connexion identiques que l'email
existe ou non ; refus de démarrer en production si le mot de passe éditeur est
resté sur sa valeur de démonstration.

---

© EDUCA Technologie — OASIS Librairie EBook & OASIS EBook Édition
