#!/usr/bin/env node
/**
 * Catalogue de départ — data/db-initial.json → PostgreSQL
 *
 * À lancer sur une base neuve (première installation, environnement de test)
 * pour disposer des catégories, des codes promo et du catalogue de référence.
 * C'est le même mécanisme que la reprise, limité au contenu versionné.
 *
 *   npm run base:semer
 */

const path = require('path');
const { spawnSync } = require('child_process');

const graine = path.join(__dirname, '..', 'data', 'db-initial.json');
const resultat = spawnSync(
  process.execPath,
  [path.join(__dirname, 'migrer-json-vers-postgres.js'), graine],
  { stdio: 'inherit' }
);
process.exit(resultat.status === null ? 1 : resultat.status);
