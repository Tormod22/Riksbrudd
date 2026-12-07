# Proever tjener/start-tjener.bat paa en ekte Windows-maskin (GitHub Actions, windows-latest): pakker ut zip-en slik verten gjoer,
# i en mappe med mellomrom og norsk bokstav i navnet, og starter .bat-fila med svarene paa spoersmaalene i en fil.
#   A  uten Node.js og cloudflared, svar J og J: begge hentes til mappa, tjeneren svarer paa port 8787
#   B  samme mappe en gang til: ingen spoersmaal, tjeneren svarer
#   C  ny mappe, uten Node.js, svar N: forklaring om aa installere selv, avslutter med kode 1, ingenting hentet
#   D  ny mappe, Node.js finnes paa PC-en, svar N til cloudflared: tjeneren starter uten tunnel, node.exe hentes ikke
# (Skrevet uten norske bokstaver i selve skriptet, saa det leses likt uansett tegnsett.)
$ErrorActionPreference = 'Stop'
$script:feil = @()
function Krev($ok, $tekst) { if ($ok) { Write-Host "ok   $tekst" } else { Write-Host "FEIL $tekst"; $script:feil += $tekst } }
$zip = Join-Path $PSScriptRoot '..\..\site\tjener\riksbrudd-tjener.zip'
$temp = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { $env:TEMP }
$rot = Join-Path $temp ('Riksbrudd pr' + [char]0xF8 + 've')
$naken = "$env:SystemRoot\System32;$env:SystemRoot;$env:SystemRoot\System32\Wbem"
$full = $env:PATH
$adr = 'http://127.0.0.1:8787/'

function NyMappe($navn) {
  $m = Join-Path $rot $navn
  if (Test-Path $m) { Remove-Item $m -Recurse -Force }
  Expand-Archive -Path $zip -DestinationPath $m
  return (Join-Path $m 'riksbrudd-tjener')
}
function LesUt($mappe) {
  $f = Join-Path $mappe 'ut.txt'; if (-not (Test-Path $f)) { return '' }
  $s = [IO.File]::Open($f, 'Open', 'Read', 'ReadWrite')
  try { $r = New-Object IO.StreamReader($s, [Text.Encoding]::UTF8); return $r.ReadToEnd() } finally { $s.Dispose() }
}
function StartBat($mappe, $svar, $path) {
  [IO.File]::WriteAllText((Join-Path $mappe 'svar.txt'), $svar, [Text.Encoding]::ASCII)
  $kjor = "@echo off`r`nset `"PATH=$path`"`r`ncd /d `"%~dp0`"`r`ncall `"%~dp0start-tjener.bat`" < `"%~dp0svar.txt`" > `"%~dp0ut.txt`" 2>&1`r`nexit /b %errorlevel%`r`n"
  [IO.File]::WriteAllText((Join-Path $mappe 'kjor.cmd'), $kjor, [Text.Encoding]::ASCII)
  return Start-Process -FilePath (Join-Path $mappe 'kjor.cmd') -PassThru -WindowStyle Hidden
}
function Svarer($sek) {
  $slutt = (Get-Date).AddSeconds($sek)
  while ((Get-Date) -lt $slutt) {
    try { $r = Invoke-WebRequest -UseBasicParsing -Uri $adr -TimeoutSec 3; if ($r.StatusCode -eq 200) { return $r.Content } } catch { }
    Start-Sleep -Seconds 2
  }
  return $null
}
function Stopp($p) {
  if ($p -and -not $p.HasExited) { & taskkill.exe /F /T /PID $p.Id 2>$null | Out-Null }
  Get-Process node, cloudflared -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($rot) } | Stop-Process -Force -ErrorAction SilentlyContinue
  for ($i = 0; $i -lt 20; $i++) { try { Invoke-WebRequest -UseBasicParsing -Uri $adr -TimeoutSec 2 | Out-Null; Start-Sleep 1 } catch { return } }
}
function Vis($navn, $tekst) { Write-Host "----- ${navn}: det verten ser -----"; Write-Host $tekst; Write-Host '-----' }

Write-Host "Windows: $([Environment]::OSVersion.VersionString)  mappe: $rot"
Krev (Test-Path $zip) 'zip-fila finnes'

# ---------- A: uten Node.js og cloudflared, svar J og J ----------
$A = NyMappe 'A'
$p = StartBat $A "J`r`nJ`r`n`r`n" $naken
$side = Svarer 420
$ut = LesUt $A
Krev ($null -ne $side -and $side -match 'Riksbrudd-tjeneren') 'A: tjeneren svarer paa port 8787 etter at Node.js og cloudflared er hentet'
Krev (Test-Path (Join-Path $A 'node.exe')) 'A: node.exe ligger i mappa'
Krev (Test-Path (Join-Path $A 'cloudflared.exe')) 'A: cloudflared.exe ligger i mappa'
Krev (-not (Test-Path (Join-Path $A 'node.tmp')) -and -not (Test-Path (Join-Path $A 'cloudflared.tmp'))) 'A: ingen halve nedlastinger ligger igjen'
Krev ($ut -match 'Node\.js er hentet' -and $ut -match 'cloudflared er hentet') 'A: vinduet sier at begge er hentet'
Krev ($ut -match 'Riksbrudd-tjeneren kj') 'A: tjeneren skriver at den kjoerer'
# tunnelen (cloudflare kan vaere treg eller nede: bare opplysning)
$tunnel = $false; for ($i = 0; $i -lt 30 -and -not $tunnel; $i++) { $ut = LesUt $A; $tunnel = $ut -match 'trycloudflare\.com'; if (-not $tunnel) { Start-Sleep 2 } }
Write-Host ("merk A: tunnelen " + $(if ($tunnel) { 'kom opp (trycloudflare-adresse i vinduet)' } else { 'kom ikke opp paa 60 s (ikke en feil i .bat-fila)' }))
Krev (-not ($ut -match 'is not recognized|kjennes ikke igjen|cannot find the batch label|finner ikke den angitte')) 'A: ingen feilmeldinger fra cmd'
Vis 'A' $ut
Stopp $p

# ---------- B: samme mappe en gang til ----------
$p = StartBat $A "`r`n`r`n" $naken
$side = Svarer 90
$ut = LesUt $A
Krev ($null -ne $side) 'B: andre start i samme mappe: tjeneren svarer'
Krev (-not ($ut -match 'Vil du hente')) 'B: ingen spoersmaal naar alt ligger i mappa'
Vis 'B' $ut
Stopp $p

# ---------- C: uten Node.js, svar N ----------
$C = NyMappe 'C'
$p = StartBat $C "N`r`n`r`n`r`n" $naken
$ferdig = $p.WaitForExit(60000)
$ut = LesUt $C
Krev ($ferdig -and $p.ExitCode -eq 1) "C: nei til Node.js: avslutter med kode 1 (ferdig: $ferdig, kode: $(if ($ferdig) { $p.ExitCode } else { '-' }))"
Krev ($ut -match 'installere Node\.js selv' -and $ut -match 'nodejs\.org') 'C: forklaringen om aa installere selv staar i vinduet'
Krev (-not (Test-Path (Join-Path $C 'node.exe'))) 'C: ingenting er hentet'
Vis 'C' $ut
Stopp $p

# ---------- D: Node.js finnes paa PC-en, svar N til cloudflared ----------
$harNode = $null -ne (Get-Command node -ErrorAction SilentlyContinue)
if ($harNode) {
  $D = NyMappe 'D'
  $p = StartBat $D "N`r`n`r`n`r`n" $full
  $side = Svarer 90
  $ut = LesUt $D
  Krev ($null -ne $side) 'D: med Node.js paa PC-en starter tjeneren'
  Krev (-not (Test-Path (Join-Path $D 'node.exe')) -and -not ($ut -match 'har ikke Node\.js')) 'D: Node.js hentes ikke naar den finnes'
  if (Get-Command cloudflared -ErrorAction SilentlyContinue) { Write-Host 'merk D: cloudflared finnes paa maskinen - spoersmaalet kom ikke' }
  else { Krev ($ut -match 'Vil du hente cloudflared' -and $ut -match 'Fant ikke cloudflared' -and -not (Test-Path (Join-Path $D 'cloudflared.exe'))) 'D: nei til cloudflared: tjeneren starter uten tunnel' }
  Vis 'D' $ut
  Stopp $p
} else { Write-Host 'merk D: maskinen har ikke Node.js - ikke proevd' }

if ($script:feil.Count) { Write-Host "$($script:feil.Count) FEIL"; exit 1 }
Write-Host 'Alt ok'
