# Déploiement sur le VPS OVH

Guide complet pour mettre OASIS EBook Création en ligne sur un VPS OVHcloud,
avec PostgreSQL, Nginx et HTTPS, sous un sous-domaine d'`educasoft.tech`
comme les autres plateformes de l'écosystème.

Comptez une heure pour la première installation. Les mises à jour suivantes
prennent deux minutes (voir la dernière section).

---

## Avant de commencer

Il vous faut :

- un VPS OVH sous Ubuntu 22.04 ou 24.04, avec un accès SSH root ou sudo ;
- l'adresse IP du VPS ;
- l'accès à l'espace client OVH pour créer l'enregistrement DNS ;
- vos clés PLOP PLOP (`PLOP_CLIENT_ID`, `PLOP_CLIENT_SECRET`), si vous voulez
  encaisser dès la mise en ligne. Sans elles, la plateforme démarre en mode
  démonstration : le catalogue et les comptes fonctionnent, les paiements sont
  simulés.

**Le sous-domaine.** Choisissez-le d'abord, tout le reste en dépend. Dans
ce guide : `ebook.educasoft.tech`. Remplacez-le partout par le vôtre.

---

## 1. Le DNS, en premier

Dans l'espace client OVH → *Noms de domaine* → `educasoft.tech` → *Zone DNS*,
ajoutez un enregistrement :

| Type | Sous-domaine | Cible                  |
|------|--------------|------------------------|
| A    | `ebook`      | l'adresse IP du VPS    |

Faites-le avant tout le reste : la propagation prend de quelques minutes à
quelques heures, et le certificat HTTPS ne peut pas être délivré tant que le
nom ne résout pas. Vérifiez depuis votre poste :

```bash
nslookup ebook.educasoft.tech
```

---

## 2. Préparer le VPS

Connectez-vous en SSH, puis installez ce qu'il faut :

```bash
sudo apt update && sudo apt upgrade -y

# Node.js 22 (le dépôt Ubuntu est trop ancien)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# PostgreSQL, Nginx, Git, Certbot
sudo apt install -y postgresql postgresql-contrib nginx git certbot python3-certbot-nginx

node -v && psql --version
```

### Le pare-feu

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

PostgreSQL n'apparaît pas dans cette liste, et c'est voulu : la base écoute
uniquement sur `127.0.0.1` et n'est jamais jointe depuis l'extérieur.

### Un utilisateur dédié

Le service ne tourne pas en root — si la plateforme est compromise, l'intrus
ne doit pas être administrateur de la machine.

```bash
sudo adduser --system --group --home /var/www/oasis-ebook oasis
sudo mkdir -p /var/lib/oasis-ebook/fichiers
sudo chown -R oasis:oasis /var/lib/oasis-ebook
```

---

## 3. La base de données

```bash
sudo -u postgres psql
```

Dans l'invite `psql`, en remplaçant le mot de passe par un mot de passe long
et unique (gardez-le, il va dans la configuration) :

```sql
CREATE DATABASE oasis_ebook;
CREATE USER oasis WITH PASSWORD 'un-mot-de-passe-long-et-unique';
GRANT ALL PRIVILEGES ON DATABASE oasis_ebook TO oasis;
\c oasis_ebook
GRANT ALL ON SCHEMA public TO oasis;
\q
```

L'utilisateur `oasis` n'a volontairement **pas** le droit `CREATEDB` : en
production, `prisma migrate deploy` n'en a pas besoin. Seule la commande de
développement `prisma migrate dev` l'exige, et elle ne doit jamais tourner
sur le serveur de production.

---

## 4. Le code

```bash
sudo -u oasis git clone https://github.com/Michaeljacques-ht/OASIS-EBOOK-CREATION.git /var/www/oasis-ebook
cd /var/www/oasis-ebook
sudo -u oasis npm ci --omit=dev
```

---

## 5. La configuration

Les secrets vivent hors du dépôt, dans un fichier que seul l'utilisateur du
service peut lire :

```bash
sudo nano /etc/oasis-ebook.env
```

```ini
DATABASE_URL=postgresql://oasis:un-mot-de-passe-long-et-unique@127.0.0.1:5432/oasis_ebook?schema=public
ADMIN_MDP=votre-mot-de-passe-editeur
PLOP_CLIENT_ID=pp_votre_identifiant_marchand
PLOP_CLIENT_SECRET=votre_cle_secrete
PORT=3000
HOTE=127.0.0.1
NODE_ENV=production
DOSSIER_FICHIERS=/var/lib/oasis-ebook/fichiers
```

```bash
sudo chown oasis:oasis /etc/oasis-ebook.env
sudo chmod 600 /etc/oasis-ebook.env
```

`HOTE=127.0.0.1` fait écouter Node sur la boucle locale uniquement : le port
3000 n'est pas joignable depuis Internet, tout passe par Nginx.

En production, le serveur **refuse de démarrer** si `DATABASE_URL` est absente
ou si `ADMIN_MDP` est resté sur sa valeur de démonstration. C'est délibéré :
mieux vaut un service qui ne démarre pas qu'une boutique dont le mot de passe
éditeur est public.

---

## 6. Créer les tables

```bash
cd /var/www/oasis-ebook
sudo -u oasis env $(grep -v '^#' /etc/oasis-ebook.env | xargs) npx prisma migrate deploy
sudo -u oasis env $(grep -v '^#' /etc/oasis-ebook.env | xargs) npx prisma generate
```

Puis, **au choix** :

**Installation neuve** — le catalogue de référence :

```bash
sudo -u oasis env $(grep -v '^#' /etc/oasis-ebook.env | xargs) npm run base:semer
```

**Reprise depuis l'ancienne version JSON** — si la plateforme tournait déjà
sur Render avec des clients et des commandes. Récupérez `data/db.json` et
`data/fichiers/` depuis le disque persistant de Render, déposez-les sur le
VPS, puis :

```bash
sudo -u oasis cp -r fichiers/* /var/lib/oasis-ebook/fichiers/
sudo -u oasis env $(grep -v '^#' /etc/oasis-ebook.env | xargs) npm run base:reprendre -- /chemin/vers/db.json
```

Le script affiche un tableau de ce qu'il a repris, collection par collection.
Il est rejouable : relancé, il ignore ce qui est déjà en base. Les mots de
passe des clients sont repris tels quels — ce sont déjà des empreintes
scrypt — donc personne n'a à refaire son mot de passe.

---

## 7. Le service

```bash
sudo cp deploiement/oasis-ebook.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now oasis-ebook
sudo systemctl status oasis-ebook
```

Vérifiez que le serveur répond, sur la machine même :

```bash
curl http://127.0.0.1:3000/api/sante
# → {"ok":true,"base":"postgresql"}
```

Les journaux, en direct :

```bash
sudo journalctl -u oasis-ebook -f
```

---

## 8. Nginx et HTTPS

```bash
sudo cp deploiement/nginx-oasis-ebook.conf /etc/nginx/sites-available/oasis-ebook
sudo nano /etc/nginx/sites-available/oasis-ebook   # remplacez le sous-domaine
sudo ln -s /etc/nginx/sites-available/oasis-ebook /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Puis le certificat, une fois que le DNS résout :

```bash
sudo certbot --nginx -d ebook.educasoft.tech
```

Certbot installe le certificat, ajoute la redirection vers HTTPS et programme
le renouvellement automatique. Vérifiez-le :

```bash
sudo certbot renew --dry-run
```

La plateforme est en ligne : `https://ebook.educasoft.tech/librairie/`

---

## 9. Les sauvegardes

À faire le jour de la mise en ligne, pas « plus tard » : la première vente
arrive vite.

```bash
sudo cp deploiement/sauvegarde.sh /usr/local/bin/oasis-sauvegarde
sudo chmod +x /usr/local/bin/oasis-sauvegarde
sudo /usr/local/bin/oasis-sauvegarde          # un essai tout de suite
sudo crontab -e
```

```
15 2 * * * /usr/local/bin/oasis-sauvegarde >> /var/log/oasis-sauvegarde.log 2>&1
```

**La base et les fichiers vont ensemble.** La base ne contient que les *noms*
des couvertures, des documents et des portraits, jamais leur contenu. Une base
restaurée sans `/var/lib/oasis-ebook/fichiers` donne un catalogue sans
couvertures et des acheteurs qui ne peuvent plus télécharger leur livre.

Et une sauvegarde qui reste sur le VPS ne protège de rien si le VPS est perdu.
La dernière section du script montre comment la recopier vers l'Object Storage
d'OVH ou un autre serveur — décommentez la ligne qui vous convient.

---

## 10. Mettre à jour la plateforme

Une fois l'installation faite, chaque mise à jour tient en quelques lignes :

```bash
cd /var/www/oasis-ebook
sudo -u oasis git pull
sudo -u oasis npm ci --omit=dev
sudo -u oasis env $(grep -v '^#' /etc/oasis-ebook.env | xargs) npx prisma migrate deploy
sudo -u oasis env $(grep -v '^#' /etc/oasis-ebook.env | xargs) npx prisma generate
sudo systemctl restart oasis-ebook
sudo systemctl status oasis-ebook
```

Faites une sauvegarde avant toute mise à jour qui contient une migration :

```bash
sudo /usr/local/bin/oasis-sauvegarde
```

---

## En cas de problème

**Le service ne démarre pas.**

```bash
sudo journalctl -u oasis-ebook -n 50 --no-pager
```

Les deux causes les plus fréquentes sont annoncées explicitement au
démarrage : `DATABASE_URL` absente, ou `ADMIN_MDP` resté sur sa valeur de
démonstration.

**« PostgreSQL injoignable ».** Vérifiez que le service tourne et que le mot
de passe de la chaîne de connexion est le bon :

```bash
sudo systemctl status postgresql
sudo -u oasis psql "$(grep DATABASE_URL /etc/oasis-ebook.env | cut -d= -f2-)" -c 'SELECT 1;'
```

**502 Bad Gateway.** Nginx tourne mais Node non, ou pas sur le bon port.
Comparez `PORT` dans `/etc/oasis-ebook.env` et le `proxy_pass` du fichier
Nginx, puis `curl http://127.0.0.1:3000/api/sante`.

**Un import de livre échoue au-delà de quelques mégaoctets.** C'est Nginx qui
coupe. Relevez `client_max_body_size` dans le fichier de site — un document de
25 Mo envoyé en base64 pèse environ 34 Mo sur le réseau.

**Les couvertures ne s'affichent plus après une restauration.** La base a été
restaurée sans les fichiers. Restaurez l'archive `fichiers_*.tar.gz` de la
même date dans `/var/lib/oasis-ebook/`.

---

## Ce qui reste à faire après la mise en ligne

Deux points connus, à traiter séparément :

1. **La route de téléchargement accepte encore `?email=`.** Un acheteur
   identifié par sa seule adresse électronique, c'est une protection qui n'en
   est pas : qui connaît l'adresse d'un client peut récupérer son livre. La
   route accepte désormais aussi le jeton de session, qui est le chemin sûr ;
   il reste à faire basculer la page « Ma bibliothèque » sur ce chemin, puis à
   retirer le paramètre `?email=`.

2. **PDF.js et les polices viennent de CDN externes.** Tant que c'est le cas,
   aucune politique de sécurité de contenu stricte n'est possible, et les
   visiteurs dépendent de serveurs tiers. Les rapatrier sur le VPS réglerait
   les deux à la fois.
