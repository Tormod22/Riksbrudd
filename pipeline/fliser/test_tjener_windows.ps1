# Proever tjener/start-tjener.bat paa en ekte Windows-maskin (GitHub Actions, windows-latest): pakker ut zip-en slik verten gjoer,
# i en mappe med mellomrom og norsk bokstav i navnet, og starter .bat-fila. Svarene gis som TASTETRYKK i vinduet til .bat-fila
# (AttachConsole + WriteConsoleInput), slik verten gjoer det. Svar fra en fil virket ikke i foerste forsoek 7. des
# ('ERROR: The file is either empty or does not contain the valid choices'), enda choice alene leser en fil fint i begge
# tegnsett (se merk-linjene). Aarsaken er ikke funnet; tastetrykk er uansett det verten gjoer.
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
function StartBat($mappe, $path) {
  $kjor = "@echo off`r`nset `"PATH=$path`"`r`ncd /d `"%~dp0`"`r`ncall `"%~dp0start-tjener.bat`" > `"%~dp0ut.txt`" 2>&1`r`nexit /b %errorlevel%`r`n"
  [IO.File]::WriteAllText((Join-Path $mappe 'kjor.cmd'), $kjor, [Text.Encoding]::ASCII)
  return Start-Process -FilePath (Join-Path $mappe 'kjor.cmd') -PassThru -WindowStyle Hidden
}
# Venter til teksten staar i vinduet (ut.txt)
function Vent($mappe, $monster, $sek) {
  $slutt = (Get-Date).AddSeconds($sek)
  while ((Get-Date) -lt $slutt) { if ((LesUt $mappe) -match $monster) { Start-Sleep -Milliseconds 700; return $true }; Start-Sleep -Milliseconds 500 }
  return $false
}
# Et tastetrykk i vinduet til .bat-fila. Gjoeres av en egen pwsh, fordi den maa slippe sitt eget vindu (FreeConsole) foerst.
$cs = Join-Path $temp 'Tast.cs'
[IO.File]::WriteAllText($cs, @'
using System;
using System.Runtime.InteropServices;
public static class Tast {
  [StructLayout(LayoutKind.Explicit, Size = 20)]
  public struct Rec {
    [FieldOffset(0)] public ushort EventType;
    [FieldOffset(4)] public int KeyDown;
    [FieldOffset(8)] public ushort Repeat;
    [FieldOffset(10)] public ushort Vk;
    [FieldOffset(12)] public ushort Scan;
    [FieldOffset(14)] public ushort Ch;
    [FieldOffset(16)] public uint Ctrl;
  }
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool FreeConsole();
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool AttachConsole(uint pid);
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr CreateFileW(string n, uint a, uint s, IntPtr p, uint d, uint f, IntPtr t);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool WriteConsoleInputW(IntPtr h, Rec[] b, uint n, out uint w);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("user32.dll")] static extern short VkKeyScanW(char c);
  [DllImport("user32.dll")] static extern uint MapVirtualKeyW(uint c, uint t);
  public static string Trykk(uint pid, char c) {
    FreeConsole();
    if (!AttachConsole(pid)) return "AttachConsole feilet, kode " + Marshal.GetLastWin32Error();
    IntPtr h = CreateFileW("CONIN$", 0xC0000000u, 3, IntPtr.Zero, 3, 0, IntPtr.Zero);
    if (h == new IntPtr(-1)) return "CONIN feilet, kode " + Marshal.GetLastWin32Error();
    ushort vk = (ushort)(VkKeyScanW(c) & 0xff);
    ushort sc = (ushort)MapVirtualKeyW(vk, 0);
    Rec[] b = new Rec[2];
    b[0].EventType = 1; b[0].KeyDown = 1; b[0].Repeat = 1; b[0].Vk = vk; b[0].Scan = sc; b[0].Ch = (ushort)c;
    b[1] = b[0]; b[1].KeyDown = 0;
    uint w; bool ok = WriteConsoleInputW(h, b, 2, out w);
    int e = Marshal.GetLastWin32Error(); CloseHandle(h); FreeConsole();
    return ok && w == 2 ? "ok" : "WriteConsoleInput feilet, kode " + e;
  }
}
'@, [Text.Encoding]::ASCII)
function Trykk($p, [int]$tegn, $hva) {
  $res = Join-Path $temp 'trykk-ut.txt'; if (Test-Path $res) { Remove-Item $res -Force }
  & pwsh -NoProfile -Command "Add-Type -Path '$cs'; [IO.File]::WriteAllText('$res', [Tast]::Trykk($($p.Id), [char]$tegn)); [Environment]::Exit(0)" 2>&1 | Out-Null
  $r = if (Test-Path $res) { [IO.File]::ReadAllText($res) } else { 'ingen svar fra hjelperen' }
  Krev ($r -eq 'ok') "tastetrykk i vinduet ($hva): $r"
}
$PAUSE = 'Press any key|Trykk en tast'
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
# Opplysning: leser choice svaret fra en fil naar den kjoeres alene?
$diag = Join-Path $temp 'svar-diag.txt'; [IO.File]::WriteAllText($diag, "J`r`n", [Text.Encoding]::ASCII)
foreach ($cp in 65001, 437) {
  try {
    $r = (& cmd.exe /c "chcp $cp >nul & choice /c JN /m test < `"$diag`"" 2>&1 | Out-String).Trim() -replace '\s+', ' '
    Write-Host "merk choice med svar fra fil, tegnsett ${cp}: kode $LASTEXITCODE - $r"
  } catch { Write-Host "merk choice med svar fra fil, tegnsett ${cp}: $_" }
}

# ---------- A: uten Node.js og cloudflared, svar J og J ----------
$A = NyMappe 'A'
$p = StartBat $A $naken
Krev (Vent $A 'Vil du hente Node' 60) 'A: spoersmaalet om aa hente Node.js kommer'
Trykk $p 74 'J til Node.js'
Krev (Vent $A 'Vil du hente cloudflared' 400) 'A: spoersmaalet om cloudflared kommer naar Node.js er hentet'
Trykk $p 74 'J til cloudflared'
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
Krev (-not ($ut -match 'ERROR:|is not recognized|kjennes ikke igjen|cannot find the batch label|finner ikke den angitte')) 'A: ingen feilmeldinger fra cmd'
Vis 'A' $ut
Stopp $p

# ---------- B: samme mappe en gang til ----------
$p = StartBat $A $naken
$side = Svarer 90
$ut = LesUt $A
Krev ($null -ne $side) 'B: andre start i samme mappe: tjeneren svarer'
Krev (-not ($ut -match 'Vil du hente')) 'B: ingen spoersmaal naar alt ligger i mappa'
Vis 'B' $ut
Stopp $p

# ---------- C: uten Node.js, svar N ----------
$C = NyMappe 'C'
$p = StartBat $C $naken
Krev (Vent $C 'Vil du hente Node' 60) 'C: spoersmaalet om aa hente Node.js kommer'
Trykk $p 78 'N til Node.js'
Krev (Vent $C $PAUSE 30) 'C: vinduet blir staaende til verten trykker en tast'
Trykk $p 13 'en tast for aa lukke'
$ferdig = $p.WaitForExit(60000)
$ut = LesUt $C
Krev ($ferdig -and $p.ExitCode -eq 1) "C: nei til Node.js: avslutter med kode 1 (ferdig: $ferdig, kode: $(if ($ferdig) { $p.ExitCode } else { '-' }))"
Krev ($ut -match 'installere Node\.js selv' -and $ut -match 'nodejs\.org') 'C: forklaringen om aa installere selv staar i vinduet'
Krev (-not (Test-Path (Join-Path $C 'node.exe')) -and -not ($ut -match 'ERROR:')) 'C: ingenting er hentet, ingen feilmelding'
Vis 'C' $ut
Stopp $p

# ---------- D: Node.js finnes paa PC-en, svar N til cloudflared ----------
$harNode = $null -ne (Get-Command node -ErrorAction SilentlyContinue)
if ($harNode) {
  $D = NyMappe 'D'
  $p = StartBat $D $full
  $harCf = $null -ne (Get-Command cloudflared -ErrorAction SilentlyContinue)
  if (-not $harCf) { Krev (Vent $D 'Vil du hente cloudflared' 60) 'D: spoersmaalet om cloudflared kommer'; Trykk $p 78 'N til cloudflared' }
  $side = Svarer 90
  $ut = LesUt $D
  Krev ($null -ne $side) 'D: med Node.js paa PC-en starter tjeneren'
  Krev (-not (Test-Path (Join-Path $D 'node.exe')) -and -not ($ut -match 'har ikke Node\.js')) 'D: Node.js hentes ikke naar den finnes'
  if ($harCf) { Write-Host 'merk D: cloudflared finnes paa maskinen - spoersmaalet kom ikke' }
  else { Krev ($ut -match 'Vil du hente cloudflared' -and $ut -match 'Fant ikke cloudflared' -and -not ($ut -match 'ERROR:') -and -not (Test-Path (Join-Path $D 'cloudflared.exe'))) 'D: nei til cloudflared: tjeneren starter uten tunnel' }
  Vis 'D' $ut
  Stopp $p
} else { Write-Host 'merk D: maskinen har ikke Node.js - ikke proevd' }

if ($script:feil.Count) { Write-Host "$($script:feil.Count) FEIL"; exit 1 }
Write-Host 'Alt ok'
