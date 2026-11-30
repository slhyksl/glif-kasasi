# Ajan 37 — Bekçi. Claude Code'u bu klasörde etkileşimsiz kipte "devam" komutuyla çalıştırır;
# oturum hangi nedenle kapanırsa kapansın bekleyip yeniden başlatır. ofis/kontrol.json içinde
# "durum": "dur" görürse durur, "duraklat" görürse yeni oturum açmadan 20 sn'de bir denetler.
#
# Komut ve seçenekler `claude --help` (2.1.332) ve resmi belgeden doğrulandı:
#   https://code.claude.com/docs/en/headless.md   (-p / --print, --allowedTools, --permission-mode)
# Bu betik izin ayarlarını DEĞİŞTİRMEZ. İzin seçeneklerini kullanıcı ofis/bekci-ayar.json'a yazar.
#
# Başlatma: masaüstündeki "Glif Kasasi Bekci" kısayolu ya da
#   powershell -NoProfile -ExecutionPolicy Bypass -File ofis\bekci.ps1

$ErrorActionPreference = 'Continue'
$Ofis = Split-Path -Parent $MyInvocation.MyCommand.Path
$Kok = Split-Path -Parent $Ofis
Set-Location $Kok
$AyarDosyasi = Join-Path $Ofis 'bekci-ayar.json'
$DurumDosyasi = Join-Path $Ofis 'bekci-durum.json'
$KontrolDosyasi = Join-Path $Ofis 'kontrol.json'
$KayitKlasoru = Join-Path $Ofis 'raporlar\bekci'
New-Item -ItemType Directory -Force -Path $KayitKlasoru | Out-Null
$Host.UI.RawUI.WindowTitle = 'Glif Kasasi - Bekci'

function Ayar-Oku {
  $ayar = [ordered]@{ komut = 'devam'; ekSecenekler = @(); beklemeDakika = 10; normalBitisBeklemeDakika = 10 }
  try {
    $j = Get-Content $AyarDosyasi -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($ad in @('komut', 'beklemeDakika', 'normalBitisBeklemeDakika')) { if ($null -ne $j.$ad) { $ayar[$ad] = $j.$ad } }
    if ($null -ne $j.ekSecenekler) { $ayar.ekSecenekler = @($j.ekSecenekler) }
  } catch { Write-Host "bekci-ayar.json okunamadi, varsayilanlar kullaniliyor." }
  return $ayar
}

function Durum-Yaz([string]$durum, [hashtable]$ek = @{}) {
  $veri = [ordered]@{ durum = $durum; zaman = (Get-Date).ToString('o') }
  foreach ($k in $ek.Keys) { $veri[$k] = $ek[$k] }
  $json = $veri | ConvertTo-Json -Compress
  [System.IO.File]::WriteAllText($DurumDosyasi, $json, (New-Object System.Text.UTF8Encoding($false)))
}

function Kontrol-Durumu {
  try { $k = Get-Content $KontrolDosyasi -Raw -Encoding UTF8 | ConvertFrom-Json; if ($k.durum) { return [string]$k.durum } } catch { }
  return 'calis'
}

function Ofis-Sunucusu {
  try { Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4777/api/saglik' -TimeoutSec 2 | Out-Null }
  catch { Start-Process -WindowStyle Hidden -FilePath 'node' -ArgumentList 'ofis\sunucu.mjs' -WorkingDirectory $Kok | Out-Null }
}

function Bekle-Kontrollu([datetime]$bitis, [string]$durum, [hashtable]$ek) {
  while ((Get-Date) -lt $bitis) {
    if ((Kontrol-Durumu) -eq 'dur') { return $false }
    Durum-Yaz $durum $ek
    Start-Sleep -Seconds 20
  }
  return $true
}

# claude komutu PATH'te yoksa resmi kurucunun koyduğu yere bak (%USERPROFILE%\.local\bin)
$Claude = (Get-Command claude -ErrorAction SilentlyContinue).Source
$Yerel = Join-Path $HOME '.local\bin\claude.exe'
if (-not $Claude -and (Test-Path $Yerel)) { $Claude = $Yerel }
if (-not $Claude) {
  Write-Host ''
  Write-Host 'claude komutu bulunamadi. Once Claude Code kurulmali:' -ForegroundColor Yellow
  Write-Host '  irm https://claude.ai/install.ps1 | iex' -ForegroundColor Cyan
  Write-Host 'Sonra yeni bir pencere acip "claude" yazarak bir kez giris yap.'
  Durum-Yaz 'durduruldu' @{ neden = 'claude komutu kurulu degil' }
  Read-Host 'Kapatmak icin Enter'
  exit 1
}

$oturum = 0
# Giriş yapılmamışsa oturum açmanın anlamı yok: kullanıcıya söyle ve bekle
$giris = & $Claude auth status 2>$null | Out-String
if ($giris -match '"loggedIn":\s*false') {
  Write-Host ''
  Write-Host 'Claude Code kurulu ama giris yapilmamis. Once su satiri calistir:' -ForegroundColor Yellow
  Write-Host "  & `"$Claude`" auth login" -ForegroundColor Cyan
  Durum-Yaz 'durduruldu' @{ neden = 'claude girisi yapilmamis' }
  Read-Host 'Kapatmak icin Enter'
  exit 1
}
Write-Host "Bekci basladi: $Kok"
while ($true) {
  $k = Kontrol-Durumu
  if ($k -eq 'dur') { Durum-Yaz 'durduruldu'; Write-Host 'DUR komutu goruldu. Bekci kapaniyor.'; break }
  if ($k -eq 'duraklat') { Durum-Yaz 'duraklatildi'; Start-Sleep -Seconds 20; continue }

  Ofis-Sunucusu
  $ayar = Ayar-Oku
  $oturum++
  $kayit = Join-Path $KayitKlasoru ('oturum-{0:yyyyMMdd-HHmmss}.log' -f (Get-Date))
  Durum-Yaz 'calisiyor' @{ oturum = $oturum; kayit = $kayit }
  Write-Host ("[{0:HH:mm:ss}] Oturum {1} basladi. Kayit: {2}" -f (Get-Date), $oturum, $kayit)

  $argumanlar = @('-p', $ayar.komut) + $ayar.ekSecenekler
  & $Claude @argumanlar 2>&1 | Out-File -FilePath $kayit -Append -Encoding utf8
  $cikis = $LASTEXITCODE
  Write-Host ("[{0:HH:mm:ss}] Oturum {1} bitti (cikis kodu {2})." -f (Get-Date), $oturum, $cikis)

  if ((Kontrol-Durumu) -eq 'dur') { Durum-Yaz 'durduruldu'; break }
  $dakika = if ($cikis -eq 0) { $ayar.normalBitisBeklemeDakika } else { $ayar.beklemeDakika }
  $sonraki = (Get-Date).AddMinutes([double]$dakika)
  $ad = if ($cikis -eq 0) { 'ara' } else { 'sinir_bekleniyor' }
  Write-Host ("Bir sonraki deneme: {0:HH:mm}" -f $sonraki)
  if (-not (Bekle-Kontrollu $sonraki $ad @{ oturum = $oturum; sonCikisKodu = $cikis; sonrakiDeneme = $sonraki.ToString('o') })) {
    Durum-Yaz 'durduruldu'; break
  }
}
