-- CreateTable
CREATE TABLE "livre" (
    "id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "auteur" TEXT NOT NULL,
    "prix" INTEGER NOT NULL,
    "categorie" TEXT NOT NULL,
    "niveau" TEXT NOT NULL,
    "matiere" TEXT NOT NULL,
    "note" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avis" INTEGER NOT NULL DEFAULT 0,
    "ventes" INTEGER NOT NULL DEFAULT 0,
    "pages" INTEGER NOT NULL DEFAULT 200,
    "taille" TEXT NOT NULL,
    "langue" TEXT NOT NULL DEFAULT 'Français',
    "format" TEXT NOT NULL DEFAULT 'PDF',
    "isbn" TEXT NOT NULL,
    "couleur" TEXT NOT NULL DEFAULT '#0B1B3A',
    "couleur2" TEXT NOT NULL DEFAULT '#F5B32E',
    "nouveaute" BOOLEAN NOT NULL DEFAULT true,
    "en_vente" BOOLEAN NOT NULL DEFAULT true,
    "edition_educa" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT NOT NULL DEFAULT '',
    "mots_cles" TEXT[],
    "extrait" TEXT NOT NULL DEFAULT '',
    "couverture_fichier" TEXT,
    "couverture_url" TEXT,
    "document_fichier" TEXT,
    "document_disponible" BOOLEAN NOT NULL DEFAULT false,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "maj_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "livre_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorie" (
    "nom" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "categorie_pkey" PRIMARY KEY ("nom")
);

-- CreateTable
CREATE TABLE "code_promo" (
    "code" TEXT NOT NULL,
    "taux" DOUBLE PRECISION NOT NULL,
    "cree_le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "code_promo_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "compte" (
    "email" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "mot_de_passe" TEXT NOT NULL,
    "telephone" TEXT NOT NULL DEFAULT '',
    "ville" TEXT NOT NULL DEFAULT '',
    "inscrit" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auteur_lie" TEXT,

    CONSTRAINT "compte_pkey" PRIMARY KEY ("email")
);

-- CreateTable
CREATE TABLE "session" (
    "jeton" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "cree" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expire" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("jeton")
);

-- CreateTable
CREATE TABLE "favori" (
    "email" TEXT NOT NULL,
    "livre_id" TEXT NOT NULL,
    "ajoute" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favori_pkey" PRIMARY KEY ("email","livre_id")
);

-- CreateTable
CREATE TABLE "commande" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "email" TEXT NOT NULL,
    "nom" TEXT NOT NULL DEFAULT '',
    "sous_total" INTEGER NOT NULL,
    "remise" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "paiement" TEXT NOT NULL DEFAULT 'MonCash',
    "paye" BOOLEAN NOT NULL DEFAULT false,
    "statut" TEXT NOT NULL,
    "mode_paiement" TEXT,
    "methode_passerelle" TEXT,
    "transaction_id" TEXT,
    "date_transaction" TEXT,

    CONSTRAINT "commande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ligne_commande" (
    "id" SERIAL NOT NULL,
    "commande_id" TEXT NOT NULL,
    "livre_id" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "prix" INTEGER NOT NULL,
    "quantite" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ligne_commande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "etape_suivi" (
    "id" SERIAL NOT NULL,
    "commande_id" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL,
    "libelle" TEXT NOT NULL,
    "date" TIMESTAMP(3),

    CONSTRAINT "etape_suivi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auteur_profil" (
    "nom" TEXT NOT NULL,
    "titre_professionnel" TEXT NOT NULL DEFAULT '',
    "biographie" TEXT NOT NULL DEFAULT '',
    "ville" TEXT NOT NULL DEFAULT '',
    "formation" TEXT NOT NULL DEFAULT '',
    "site_web" TEXT NOT NULL DEFAULT '',
    "facebook" TEXT NOT NULL DEFAULT '',
    "linkedin" TEXT NOT NULL DEFAULT '',
    "email_public" TEXT NOT NULL DEFAULT '',
    "disponible_pour" TEXT[],
    "photo_fichier" TEXT,
    "photo_url" TEXT,
    "maj_le" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "auteur_profil_pkey" PRIMARY KEY ("nom")
);

-- CreateTable
CREATE TABLE "manuscrit" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "titre" TEXT NOT NULL,
    "genre" TEXT NOT NULL DEFAULT '',
    "resume" TEXT NOT NULL DEFAULT '',
    "statut" TEXT NOT NULL DEFAULT 'reçu',
    "telephone" TEXT NOT NULL DEFAULT '',
    "ville_pays" TEXT NOT NULL DEFAULT '',
    "profession" TEXT NOT NULL DEFAULT '',
    "biographie" TEXT NOT NULL DEFAULT '',
    "publications_anterieures" TEXT NOT NULL DEFAULT 'Aucune',
    "details_publications" TEXT NOT NULL DEFAULT '',
    "site_ou_reseaux" TEXT NOT NULL DEFAULT '',
    "public_cible" TEXT NOT NULL DEFAULT '',
    "nb_pages" TEXT NOT NULL DEFAULT '',
    "etat_manuscrit" TEXT NOT NULL DEFAULT 'Terminé',
    "motivation" TEXT NOT NULL DEFAULT '',
    "fichier_document" TEXT,
    "document_nom_original" TEXT,
    "fichier_couverture" TEXT,

    CONSTRAINT "manuscrit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message" (
    "id" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telephone" TEXT NOT NULL DEFAULT '',
    "sujet" TEXT NOT NULL DEFAULT 'Autre',
    "message" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'nouveau',

    CONSTRAINT "message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "newsletter" (
    "email" TEXT NOT NULL,
    "inscrit" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "newsletter_pkey" PRIMARY KEY ("email")
);

-- CreateTable
CREATE TABLE "retrait" (
    "reference" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,
    "methode" TEXT NOT NULL,
    "destinataire" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "succes" BOOLEAN NOT NULL DEFAULT false,
    "statut" TEXT NOT NULL,
    "transaction_id" TEXT,
    "frais" DOUBLE PRECISION,
    "solde_apres" DOUBLE PRECISION,
    "message" TEXT NOT NULL DEFAULT '',
    "code_erreur" TEXT,
    "etape" TEXT,

    CONSTRAINT "retrait_pkey" PRIMARY KEY ("reference")
);

-- CreateIndex
CREATE INDEX "livre_en_vente_categorie_niveau_matiere_idx" ON "livre"("en_vente", "categorie", "niveau", "matiere");

-- CreateIndex
CREATE INDEX "livre_edition_educa_idx" ON "livre"("edition_educa");

-- CreateIndex
CREATE INDEX "livre_auteur_idx" ON "livre"("auteur");

-- CreateIndex
CREATE INDEX "compte_auteur_lie_idx" ON "compte"("auteur_lie");

-- CreateIndex
CREATE INDEX "session_email_idx" ON "session"("email");

-- CreateIndex
CREATE INDEX "session_expire_idx" ON "session"("expire");

-- CreateIndex
CREATE INDEX "favori_livre_id_idx" ON "favori"("livre_id");

-- CreateIndex
CREATE INDEX "commande_email_paye_idx" ON "commande"("email", "paye");

-- CreateIndex
CREATE INDEX "commande_date_idx" ON "commande"("date");

-- CreateIndex
CREATE INDEX "ligne_commande_commande_id_idx" ON "ligne_commande"("commande_id");

-- CreateIndex
CREATE INDEX "ligne_commande_livre_id_idx" ON "ligne_commande"("livre_id");

-- CreateIndex
CREATE UNIQUE INDEX "etape_suivi_commande_id_ordre_key" ON "etape_suivi"("commande_id", "ordre");

-- CreateIndex
CREATE INDEX "manuscrit_statut_date_idx" ON "manuscrit"("statut", "date");

-- CreateIndex
CREATE INDEX "message_statut_date_idx" ON "message"("statut", "date");

-- CreateIndex
CREATE INDEX "retrait_date_idx" ON "retrait"("date");

-- AddForeignKey
ALTER TABLE "compte" ADD CONSTRAINT "compte_auteur_lie_fkey" FOREIGN KEY ("auteur_lie") REFERENCES "auteur_profil"("nom") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_email_fkey" FOREIGN KEY ("email") REFERENCES "compte"("email") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favori" ADD CONSTRAINT "favori_email_fkey" FOREIGN KEY ("email") REFERENCES "compte"("email") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favori" ADD CONSTRAINT "favori_livre_id_fkey" FOREIGN KEY ("livre_id") REFERENCES "livre"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ligne_commande" ADD CONSTRAINT "ligne_commande_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commande"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ligne_commande" ADD CONSTRAINT "ligne_commande_livre_id_fkey" FOREIGN KEY ("livre_id") REFERENCES "livre"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "etape_suivi" ADD CONSTRAINT "etape_suivi_commande_id_fkey" FOREIGN KEY ("commande_id") REFERENCES "commande"("id") ON DELETE CASCADE ON UPDATE CASCADE;
