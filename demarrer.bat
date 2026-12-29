@echo off
REM ─────────────────────────────────────────────────────────────
REM  OASIS EBook Création — démarrage Windows
REM
REM  Prérequis, une seule fois :
REM    1. Installer Node.js 20+ et PostgreSQL 16
REM    2. Créer la base       : createdb oasis_ebook
REM    3. Copier .env.exemple en .env et renseigner DATABASE_URL
REM
REM  Ce script s'occupe du reste : dépendances, tables, catalogue.
REM ─────────────────────────────────────────────────────────────
@chcp 65001 >nul
cd /d "%~dp0"

if not exist ".env" (
  echo.
  echo   Fichier .env introuvable.
  echo   Copiez .env.exemple en .env et renseignez DATABASE_URL,
  echo   puis relancez ce script.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo Installation des dependances...
  call npm install || goto :erreur
)

echo Mise a jour des tables...
call npx prisma migrate deploy || goto :erreur
call npx prisma generate >nul || goto :erreur

echo Demarrage d'OASIS EBook Creation...
node server.js
pause
exit /b 0

:erreur
echo.
echo   Une etape a echoue. Verifiez que PostgreSQL tourne et que
echo   DATABASE_URL est correcte dans le fichier .env
echo.
pause
exit /b 1
