@echo off
rem ARKimede - avvio su Windows con un doppio clic. Serve Docker Desktop.
rem La prima volta costruisce le immagini: 5-10 minuti.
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
if not exist .env.local (
  copy .env.docker.example .env.local >nul
  echo Ho creato .env.local: scrivi la chiave Groq ^(e, se ce l'hai, GOOGLE_GENERATIVE_AI_API_KEY^) dopo GROQ_API_KEY= e salva.
  echo Senza chiavi si naviga il metamodello; chat, Solution Architect e parser restano spenti.
  notepad .env.local
)
echo Avvio di ARKimede (database e interfaccia)...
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
echo Resta acceso anche chiudendo questa finestra. Per fermarlo: ferma-arkimede.bat
pause
