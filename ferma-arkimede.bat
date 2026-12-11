@echo off
rem ARKimede - ferma tutti i servizi (i dati restano nei volumi Docker).
cd /d "%~dp0"
docker compose stop
echo ARKimede e' fermo. I dati sono conservati.
pause
