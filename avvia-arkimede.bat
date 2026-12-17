@echo off
rem ARKimede - avvio su Windows con un doppio clic. Serve Docker Desktop.
rem La prima volta costruisce le immagini: 5-15 minuti. Dopo un aggiornamento propone la migrazione dei dati.
setlocal
cd /d "%~dp0"
set URL=http://localhost:3001

where docker >nul 2>nul
if errorlevel 1 (
  echo Docker non e' installato. Scaricalo da https://www.docker.com/products/docker-desktop/ e riprova.
  pause & exit /b 1
)
docker info >nul 2>nul
if errorlevel 1 (
  echo Avvio Docker Desktop...
  start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
  for /l %%i in (1,1,60) do (
    docker info >nul 2>nul && goto docker_ok
    timeout /t 2 /nobreak >nul
  )
  echo Docker non risponde: aprilo a mano e riprova.
  pause & exit /b 1
)
:docker_ok
if not exist backend\.env (
  copy backend\.env.example backend\.env >nul
  echo Ho creato backend\.env: scrivi la tua chiave OpenAI dopo OPENAI_API_KEY= e salva.
  echo Senza chiave si naviga il metamodello; gli assistenti AI rispondono che il modello non e' configurato.
  if exist .env.local echo Le chiavi Groq e Gemini di .env.local non servono piu': ARKimede ora usa OpenAI.
  notepad backend\.env
)
rem dati di una versione precedente (libSQL nel volume arkimede_dati) non ancora migrati
docker volume inspect arkimede_dati >nul 2>nul
if not errorlevel 1 (
  docker volume inspect arkimede_pgdata18 >nul 2>nul
  if errorlevel 1 (
    echo Ci sono i dati di una versione precedente di ARKimede.
    choice /c SN /m "Li copio nel nuovo database adesso (consigliato)"
    if not errorlevel 2 call migra-database-pg18.bat
  )
)
echo Avvio di ARKimede (database, API, interfaccia)...
docker compose up -d --build
if errorlevel 1 ( pause & exit /b 1 )
echo Attendo che l'interfaccia sia pronta...
rem basta una risposta qualsiasi: alcune app chiedono la password (401)
for /l %%i in (1,1,180) do (
  curl -s -o nul %URL% && goto pronto
  timeout /t 2 /nobreak >nul
)
:pronto
start "" %URL%
echo ARKimede e' pronto su %URL%
rem credenziali del primo utente: il file esiste solo se la password l'ha generata la preparazione
docker compose run --rm --no-deps --entrypoint cat utenti /chiavi/primo-utente.txt > "%TEMP%\arkimede-accesso.txt" 2>nul
if not errorlevel 1 (
  echo Accesso ^(email e password del primo utente, cambiala dopo il primo ingresso^):
  type "%TEMP%\arkimede-accesso.txt"
)
del "%TEMP%\arkimede-accesso.txt" >nul 2>nul
echo Resta acceso anche chiudendo questa finestra. Per fermarlo: ferma-arkimede.bat
pause
