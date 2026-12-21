@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || goto missing
node -e "if (+process.versions.node.split('.')[0] < 24) process.exit(1)" || goto missing
if not exist "node_modules\.bin\vite.cmd" (
  echo Prvo pokretanje - instaliram pakete iz package-lock.json...
  call npm.cmd ci --no-fund --no-audit
  if errorlevel 1 goto failed
)
echo Pripremam React...
call npm.cmd run build
if errorlevel 1 goto failed
echo Otvori adresu koju ce STOL ispisati. Ovaj prozor ostavi otvoren.
call npm.cmd start
if errorlevel 1 goto failed
exit /b 0
:missing
echo Instaliraj Node.js 24 LTS sa https://nodejs.org/ i ponovo pokreni ovu datoteku.
pause
exit /b 1
:failed
echo Pokretanje nije uspjelo. Provjeri poruku iznad. Probaj npm.cmd ci u ovoj mapi.
pause
exit /b 1
