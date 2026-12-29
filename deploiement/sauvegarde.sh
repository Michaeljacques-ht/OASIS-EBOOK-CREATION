#!/usr/bin/env bash
# Sauvegarde quotidienne — OASIS EBook Création
# ---------------------------------------------
# Sauvegarde la base PostgreSQL ET les fichiers téléversés. Les deux vont
# ensemble : la base ne contient que les NOMS des couvertures, des documents
# et des portraits, pas leur contenu. Une base restaurée sans les fichiers
# donne un catalogue dont aucune couverture ne s'affiche, et des acheteurs
# qui ne peuvent plus télécharger leur livre.
#
# Installation sur le VPS :
#   sudo cp sauvegarde.sh /usr/local/bin/oasis-sauvegarde
#   sudo chmod +x /usr/local/bin/oasis-sauvegarde
#   sudo crontab -e
#     15 2 * * * /usr/local/bin/oasis-sauvegarde >> /var/log/oasis-sauvegarde.log 2>&1
#
# ⚠️ Une sauvegarde qui reste sur le même VPS ne protège de rien si le VPS
#    est perdu. Recopiez-la ailleurs — Object Storage OVH, un autre serveur,
#    ou un disque chez vous. La dernière section du script montre comment.

set -euo pipefail

DESTINATION="${OASIS_SAUVEGARDES:-/var/backups/oasis-ebook}"
FICHIERS="${DOSSIER_FICHIERS:-/var/lib/oasis-ebook/fichiers}"
BASE="${OASIS_BASE:-oasis_ebook}"
UTILISATEUR_BASE="${OASIS_UTILISATEUR_BASE:-oasis}"
JOURS_CONSERVATION="${OASIS_CONSERVATION:-30}"

horodatage="$(date +%Y-%m-%d_%Hh%M)"
mkdir -p "$DESTINATION"

echo "[$(date '+%F %T')] Sauvegarde $horodatage — début"

# ── 1. La base ──
# --clean --if-exists : le fichier peut être rejoué sur une base existante.
archive_base="$DESTINATION/base_$horodatage.sql.gz"
sudo -u postgres pg_dump --clean --if-exists --no-owner "$BASE" | gzip -9 > "$archive_base"
echo "  base      → $(du -h "$archive_base" | cut -f1)"

# ── 2. Les fichiers téléversés ──
if [ -d "$FICHIERS" ]; then
  archive_fichiers="$DESTINATION/fichiers_$horodatage.tar.gz"
  tar -czf "$archive_fichiers" -C "$(dirname "$FICHIERS")" "$(basename "$FICHIERS")"
  echo "  fichiers  → $(du -h "$archive_fichiers" | cut -f1)"
else
  echo "  fichiers  → dossier absent ($FICHIERS), rien à sauvegarder"
fi

# ── 3. Vérification : une archive vide ne sert à rien ──
if ! gzip -t "$archive_base" 2>/dev/null; then
  echo "  ✗ l'archive de la base est illisible — sauvegarde en échec"
  exit 1
fi
if [ "$(stat -c%s "$archive_base")" -lt 1024 ]; then
  echo "  ✗ l'archive de la base fait moins de 1 Ko — probablement vide"
  exit 1
fi

# ── 4. Purge des anciennes ──
supprimees=$(find "$DESTINATION" -name '*_*.gz' -mtime "+$JOURS_CONSERVATION" -print -delete | wc -l)
[ "$supprimees" -gt 0 ] && echo "  purge     → $supprimees archive(s) de plus de $JOURS_CONSERVATION jours"

# ── 5. Copie hors du VPS ──
# Décommentez la ligne qui correspond à votre solution.
#
# Object Storage OVH (nécessite « aws » configuré sur le conteneur S3) :
# aws s3 sync "$DESTINATION" s3://oasis-sauvegardes/ --endpoint-url https://s3.gra.io.cloud.ovh.net
#
# Autre serveur en SSH :
# rsync -az --delete "$DESTINATION/" sauvegarde@autre-serveur:/sauvegardes/oasis-ebook/

echo "[$(date '+%F %T')] Sauvegarde $horodatage — terminée"
echo ""
echo "Pour restaurer :"
echo "  gunzip -c $archive_base | sudo -u postgres psql $BASE"
echo "  sudo tar -xzf $DESTINATION/fichiers_$horodatage.tar.gz -C $(dirname "$FICHIERS")"
