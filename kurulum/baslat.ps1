# PistonKontrol başlatıcı (PistonKontrol.bat çağırır; inceleme 20.12.2026):
# 1. Başka klasörden açılmış eski bir PistonKontrol sunucusu çalışıyorsa onu kapatır (eski sürüm açılmasın).
# 2. Sunucuyu gizli pencerede açar ve hazır olana kadar (en çok 20 sn) bekler.
# 3. Programı Edge'in kendi penceresinde açar (yoksa Chrome, o da yoksa varsayılan tarayıcı).
# Bir sorun olursa ekrana Türkçe bir uyarı penceresi çıkar. Çıkış kodu 2 = uyarı gösterildi.
param([int]$Port = 8765)
Add-Type -AssemblyName PresentationFramework
function Mesaj([string]$m) { [System.Windows.MessageBox]::Show($m, 'PistonKontrol', 'OK', 'Warning') | Out-Null }
$Kok = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'program')).TrimEnd('\')
$Url = "http://localhost:$Port/"
$HataDosyasi = Join-Path $env:TEMP 'PistonKontrol-sunucu-hata.txt'
function Durum { try { return Invoke-RestMethod -Uri ($Url + 'kayit-durum') -TimeoutSec 2 } catch { return $null } }
function Ayni($d) { return $d -and $d.kok -and ($d.kok.TrimEnd('\') -ieq $Kok) }

Write-Host 'PistonKontrol aciliyor, lutfen bekleyin...'
if (-not (Test-Path -LiteralPath (Join-Path $Kok 'index.html'))) {
  Mesaj ("Program dosyaları bulunamadı:`n$Kok`n`nPistonKontrol klasörünün tamamını (program klasörü dahil) kopyaladığınızdan emin olun.")
  exit 2
}

$d = Durum
if ($d -and -not (Ayni $d)) {
  # Başka klasörden açılmış ya da eski sürüm sunucu: önce kibarca kapatılır, olmazsa işlemi sonlandırılır.
  try { Invoke-WebRequest -Uri ($Url + 'kapat') -Method Post -UseBasicParsing -TimeoutSec 2 | Out-Null } catch {}
  Start-Sleep -Milliseconds 800
  if (Durum) {
    Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" |
      Where-Object { $_.CommandLine -like '*sunucu.ps1*' -and $_.ProcessId -ne $PID } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 800
  }
  $d = $null
}

if (-not $d) {
  Start-Process powershell -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + (Join-Path $PSScriptRoot 'sunucu.ps1') + '"'))
  for ($i = 0; $i -lt 40 -and -not (Ayni $d); $i++) {
    Start-Sleep -Milliseconds 500
    $d = Durum
    if (-not $d -and (Test-Path -LiteralPath $HataDosyasi)) { break }
  }
}
if (-not (Ayni $d)) {
  $sebep = if (Test-Path -LiteralPath $HataDosyasi) { (Get-Content -Raw -LiteralPath $HataDosyasi).Trim() } else { 'Sunucu 20 saniyede açılmadı.' }
  Mesaj ("Program başlatılamadı.`n`nSebep: $sebep`n`nOlası nedenler:`n- $Port numaralı bağlantı noktasını başka bir program kullanıyor.`n- Bilgisayarın güvenlik ayarları ya da virüs programı PowerShell betiğini engelliyor.`n`nBilgisayarı yeniden başlatıp tekrar deneyin. Olmazsa bilgi işlem birimine BENIOKU.txt dosyasını gösterin.")
  exit 2
}
if ($d.bosGB -lt $d.minGB) {
  Mesaj ("Diskte yalnız $($d.bosGB) GB boş yer var. Kayıt sırasında boş yer $($d.minGB) GB'ın altında kaldıkça en eski kayıtlar kendiliğinden silinir.`n`nKayıtları saklamak istiyorsanız masaüstündeki PistonKontrol-Kayitlar klasörünü başka bir yere taşıyın.")
}

# Ayrı tarayıcı profili: açık olan diğer pencerelerden etkilenmez, kamera izni ve elle onay şifresi burada saklanır.
# Arka planda yavaşlatma kapalı: başka program öne gelse de analiz ve kayıt sürer.
# Deneysel özellikler açık: yüz gizleme (FaceDetector) için gerekli.
$Profil = Join-Path $env:LOCALAPPDATA 'PistonKontrol\tarayici'
$Ayar = @("--app=$Url", "--user-data-dir=`"$Profil`"", '--no-first-run', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows')
$adaylar = @(
  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
  (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe')
)
$tarayici = $adaylar | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
if ($tarayici) {
  Start-Process -FilePath $tarayici -ArgumentList $Ayar
  # Pencereyi diğer programların üstünde tutan yardımcı (çalışamazsa program yine normal açılır).
  $ustte = Join-Path $PSScriptRoot 'ustte.ps1'
  if (Test-Path -LiteralPath $ustte) { Start-Process powershell -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $ustte + '"')) }
}
else {
  Start-Process $Url
  Mesaj "Edge ya da Chrome bulunamadı; program varsayılan tarayıcıda açıldı.`n`nBu tarayıcıda yüz gizleme ve arka planda çalışma garanti değildir. Bilgisayara Microsoft Edge kurulması önerilir."
}
exit 0
