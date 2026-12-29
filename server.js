/**
 * Point d'entrée — OASIS EBook Création
 *
 * Le serveur vit désormais dans src/, découpé en couches
 * (route → controller → service → repository → base), selon le référentiel
 * technique d'EDUCA Systems. Ce fichier ne fait que le démarrer, pour que
 * `node server.js`, demarrer.bat et les anciens scripts continuent de
 * fonctionner sans changement.
 */

require('./src/serveur').demarrer();
