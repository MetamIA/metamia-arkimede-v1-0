@echo off
rem ARKimede - porta i dati della versione precedente (file libSQL nel volume arkimede_dati) nel nuovo
rem database PostgreSQL 18. Una volta sola, dopo l'aggiornamento: SOSTITUISCE i dati del nuovo database.
rem Il volume vecchio resta: toglilo quando hai verificato i dati con  docker volume rm arkimede_dati
rem Da terminale (Mac, Linux): stessi due comandi docker compose qui sotto.
setlocal
cd /d "%~dp0"

docker volume inspect arkimede_dati >nul 2>nul
if errorlevel 1 ( echo Nessun dato della versione precedente: niente da migrare. & pause & exit /b 0 )
if not exist backend\.env copy backend\.env.example backend\.env >nul

echo 1/2 Avvio di database e API (la prima volta si costruisce l'immagine)...
docker compose up -d --build --wait db backend
if errorlevel 1 ( pause & exit /b 1 )

echo 2/2 Copia dei dati da libSQL a PostgreSQL 18...
docker compose run --rm --no-deps -v arkimede_dati:/import:ro backend python -m app.seed.da_libsql /import/arkimede.db
if errorlevel 1 (
  echo Migrazione non riuscita: i dati vecchi sono intatti nel volume arkimede_dati.
  pause & exit /b 1
)
echo Fatto. Ora avvia ARKimede con avvia-arkimede.bat.
pause
