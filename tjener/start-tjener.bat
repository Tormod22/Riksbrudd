@echo off
chcp 65001 >nul
title Riksbrudd-tjeneren
cd /d "%~dp0"
rem Starter Riksbrudd-tjeneren. Mangler Node.js eller cloudflared, tilbyr den å hente dem til denne mappa.
rem Ingenting installeres på PC-en. Slett mappa, så er alt borte.

set "NODE=node"
where node >nul 2>nul
if not errorlevel 1 goto harnode
if exist "%~dp0node.exe" goto egennode

echo.
echo Denne PC-en har ikke Node.js, som tjeneren trenger for å kjøre.
echo Jeg kan hente det for deg fra nodejs.org. Det er ca. 90 MB.
echo Fila legges bare i denne mappa. Ingenting installeres på PC-en.
echo.
where curl.exe >nul 2>nul
if errorlevel 1 goto manuelt
choice /c JN /m "Vil du hente Node.js nå"
if errorlevel 2 goto manuelt
echo.
echo Henter Node.js. Det kan ta noen minutter ...
curl.exe -L --fail -o "%~dp0node.tmp" "https://nodejs.org/dist/v24.23.0/win-x64/node.exe"
if errorlevel 1 goto hentfeil
certutil -hashfile "%~dp0node.tmp" SHA256 | findstr /i /c:"1a86b01b32f129527aaf4226c334a8f75a0d318fd021c9f05112f3b8bac08c25" >nul
if errorlevel 1 goto sjekkfeil
move /y "%~dp0node.tmp" "%~dp0node.exe" >nul
echo Node.js er hentet.

:egennode
set "NODE=%~dp0node.exe"

:harnode
if exist "%~dp0cloudflared.exe" goto start
where cloudflared >nul 2>nul
if not errorlevel 1 goto start
where curl.exe >nul 2>nul
if errorlevel 1 goto start
echo.
echo For at venner utenfor huset skal kunne bli med, trengs et lite program fra Cloudflare
echo som heter cloudflared. Det er gratis og krever ingen konto. Det er ca. 60 MB.
echo Uten det kan bare de som er på samme nett som deg, bli med.
echo.
choice /c JN /m "Vil du hente cloudflared nå"
if errorlevel 2 goto start
echo.
echo Henter cloudflared ...
curl.exe -L --fail -o "%~dp0cloudflared.tmp" "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe"
if errorlevel 1 goto cffeil
move /y "%~dp0cloudflared.tmp" "%~dp0cloudflared.exe" >nul
echo cloudflared er hentet.
goto start

:cffeil
if exist "%~dp0cloudflared.tmp" del "%~dp0cloudflared.tmp"
echo.
echo Klarte ikke å hente cloudflared. Tjeneren starter uten det.
echo Da kan bare de som er på samme nett som deg, bli med. Se LESMEG.md for å hente det selv.
echo.

:start
echo.
"%NODE%" "%~dp0riksbrudd-tjener.js" --tunnel --nettleser
pause
exit /b 0

:hentfeil
if exist "%~dp0node.tmp" del "%~dp0node.tmp"
echo.
echo Klarte ikke å hente Node.js. Sjekk at PC-en er på nett, og prøv igjen.
goto manuelt

:sjekkfeil
if exist "%~dp0node.tmp" del "%~dp0node.tmp"
echo.
echo Fila som ble hentet, var ikke den riktige, så den er slettet.

:manuelt
echo.
echo Du kan også installere Node.js selv:
echo Last ned LTS-utgaven fra https://nodejs.org/ og installer den.
echo Dobbeltklikk så på start-tjener.bat igjen.
echo.
pause
exit /b 1
