# PistonKontrol bilgisayar sürümü: programı bu bilgisayarda http://localhost:8765/ adresinde açar.
# İnternet ve kurulum gerekmez (Windows'taki PowerShell yeterli). Yalnız bu bilgisayardan erişilebilir:
# başka bilgisayardan gelen her istek reddedilir (inceleme 20.12.2026).
# Canlı kamera kayıtları masaüstündeki "PistonKontrol-Kayitlar" klasörüne yazılır; hiçbir yere gönderilmez.
param([int]$Port = 8765, [double]$MinBosGB = 20)
$Root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'program')).TrimEnd('\')
$Kayit = Join-Path ([Environment]::GetFolderPath('Desktop')) 'PistonKontrol-Kayitlar'
# Yazılmakta olan kayıtlar: program 2 sn'de bir parça ekler, kayıt bitince dosya sonuç klasörüne taşınır.
$Yaz = Join-Path $Kayit '_yaziliyor'
New-Item -ItemType Directory -Force $Kayit, $Yaz | Out-Null
$HataDosyasi = Join-Path $env:TEMP 'PistonKontrol-sunucu-hata.txt'
Remove-Item -LiteralPath $HataDosyasi -Force -ErrorAction SilentlyContinue
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.json'='application/json'; '.webmanifest'='application/manifest+json'; '.png'='image/png'; '.svg'='image/svg+xml'; '.txt'='text/plain; charset=utf-8'; '.mp4'='video/mp4'; '.webm'='video/webm' }

function Benzersiz([string]$klasor, [string]$ad) {
  # Aynı adlı dosyanın üzerine yazılmaz; sonuna -2, -3 eklenir.
  $yol = Join-Path $klasor $ad; $n = 2
  while (Test-Path -LiteralPath $yol) {
    $yol = Join-Path $klasor ([IO.Path]::GetFileNameWithoutExtension($ad) + "-$n" + [IO.Path]::GetExtension($ad)); $n++
  }
  return $yol
}
function SonucKlasoru([string]$ad) {
  # Kullanıcı (16.12.2026): kayıtlar sonuca göre ayrı klasörlere: Tamam, Kontrol (uyarı olan), Elle-Onay (şifreli elle onay).
  $alt = if ($ad -match '-elle-piston\d+\.') { 'Elle-Onay' } elseif ($ad -match '-kontrol-piston\d+\.') { 'Kontrol' } elseif ($ad -match '-tamam-piston\d+\.') { 'Tamam' } else { '' }
  $hedef = if ($alt) { Join-Path $Kayit $alt } else { $Kayit }
  New-Item -ItemType Directory -Force -Path $hedef | Out-Null
  return $hedef
}
function BosGB { return [math]::Round((New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($Kayit))).AvailableFreeSpace / 1GB, 1) }
# Disk koruması (kullanıcı, 20.12.2026: en az 20 GB boş kalsın): boş yer azalınca en eski kayıtlar (video + csv) silinir.
# Silinenler kayıt klasöründeki silinen-kayitlar.txt dosyasına yazılır. Yazılmakta olan kayda dokunulmaz.
$script:sonTarama = [datetime]::MinValue
function Temizle {
  if ((BosGB) -ge $MinBosGB) { return 0 }
  if (((Get-Date) - $script:sonTarama).TotalSeconds -lt 30) { return 0 }
  $script:sonTarama = Get-Date
  $n = 0
  $eski = Get-ChildItem -LiteralPath $Kayit -Recurse -File | Where-Object { $_.Extension -in '.webm', '.mp4' -and $_.DirectoryName -ne $Yaz } | Sort-Object LastWriteTime
  foreach ($f in $eski) {
    if ((BosGB) -ge $MinBosGB) { break }
    $csv = [IO.Path]::ChangeExtension($f.FullName, '.csv')
    Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue
    if (Test-Path -LiteralPath $csv) { Remove-Item -LiteralPath $csv -Force -ErrorAction SilentlyContinue }
    Add-Content -LiteralPath (Join-Path $Kayit 'silinen-kayitlar.txt') -Encoding UTF8 -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "  disk " + $MinBosGB + " GB altina indi, silindi: " + $f.Name)
    $n++
  }
  return $n
}
function Izinli($req) {
  # Yalnız bu bilgisayar; tarayıcıdan gelen yazma isteği de yalnız programın kendi sayfasından kabul edilir.
  if (-not $req.IsLocal) { return $false }
  $o = $req.Headers['Origin']
  return (-not $o) -or ($o -eq "http://localhost:$Port")
}

# Önceki açılışta yarım kalan kayıtlar (elektrik kesintisi, çökme) "yarim" adıyla kayıt klasörüne konur.
Get-ChildItem -LiteralPath $Yaz -File | ForEach-Object {
  $ad = [IO.Path]::GetFileNameWithoutExtension($_.Name) + '-yarim' + $_.Extension
  Move-Item -LiteralPath $_.FullName -Destination (Benzersiz $Kayit $ad) -ErrorAction SilentlyContinue
}

$Bitti = @{}   # taşınan kayıtlar: geçici ad -> son yer
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
try { $l.Start() } catch {
  # Port doluysa (başka program ya da açık kalmış eski sunucu) sebep başlatıcıya bırakılır.
  Set-Content -LiteralPath $HataDosyasi -Encoding UTF8 -Value $_.Exception.Message
  exit 1
}
# Uyku önleme (kullanıcı 22.12.2026: "bilgisayar uyku moduna girmesin"): program açık olduğu sürece bilgisayar uyumaz,
# ekran kararmaz. Windows ayarı değiştirilmez; program kapanınca eski hâline döner.
try {
  Add-Type -Namespace PK -Name Guc -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);'
  [void][PK.Guc]::SetThreadExecutionState([uint32]'0x80000003')   # ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED
} catch {}
while ($l.IsListening) {
  try { $ctx = $l.GetContext() } catch { break }
  $kapat = $false
  try {
    $req = $ctx.Request; $res = $ctx.Response
    $p = [Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart('/')
    $m = $req.HttpMethod
    if (-not $req.IsLocal) {
      $res.StatusCode = 403
    } elseif ($p -eq 'kayit-durum') {
      # Program bu adresle kayıt klasörünün hazır olduğunu öğrenir; başlatıcı hangi klasörün sunulduğuna bakar.
      $j = @{ klasor = 'PistonKontrol-Kayitlar'; kok = $Root; bosGB = (BosGB); minGB = $MinBosGB } | ConvertTo-Json -Compress
      $b = [Text.Encoding]::UTF8.GetBytes($j)
      $res.ContentType = 'application/json; charset=utf-8'; $res.OutputStream.Write($b, 0, $b.Length)
    } elseif ($m -eq 'POST' -and $p -eq 'kapat') {
      # Başlatıcı, başka klasörden açılmış eski sunucuyu bununla kapatır.
      if (Izinli $req) { $res.StatusCode = 200; $kapat = $true } else { $res.StatusCode = 403 }
    } elseif ($m -eq 'POST' -and $p -match '^isik/(yesil|sari|kirmizi|kapali)$') {
      # Işıklı kule lambası: isik.json'daki COM portuna o rengin komut baytları yazılır.
      # Dosya yoksa ya da port boşsa lamba kapalı sayılır (503); program bunu sessizce geçer.
      $renk = $matches[1]; $res.StatusCode = 503
      $ayarDosyasi = Join-Path $PSScriptRoot 'isik.json'
      if (-not (Izinli $req)) { $res.StatusCode = 403 }
      elseif (Test-Path $ayarDosyasi) {
        $ayar = Get-Content -Raw -Encoding UTF8 $ayarDosyasi | ConvertFrom-Json
        $hex = $ayar.komutlar.$renk
        if ($ayar.port -and $hex) {
          $bytes = [byte[]]($hex -split '\s+' | Where-Object { $_ } | ForEach-Object { [Convert]::ToByte($_, 16) })
          $sp = New-Object System.IO.Ports.SerialPort $ayar.port, ([int]$ayar.hiz), 'None', 8, 'One'
          $sp.WriteTimeout = 1000
          try { $sp.Open(); $sp.Write($bytes, 0, $bytes.Length) } finally { $sp.Close() }
          $res.StatusCode = 204
        }
      }
    } elseif ($m -eq 'POST' -and $p -match '^ekle/(PistonKontrol-kayit-[A-Za-z0-9_-]{1,100}\.(webm|mp4))$') {
      # Kayıt parçası yazılmakta olan dosyanın sonuna eklenir.
      $ad = $matches[1]
      if (-not (Izinli $req)) { $res.StatusCode = 403 }
      else {
        $silinen = Temizle
        $bos = BosGB
        $res.AddHeader('X-Silinen', [string]$silinen); $res.AddHeader('X-Bos', [string]$bos)
        if ($bos -lt 2) { $res.StatusCode = 507 }
        else {
          # Kayıt klasörü program açıkken taşınmış ya da silinmiş olabilir (24.12.2026: öğleden sonraki 8 kaydın videosu bu yüzden yazılamadı).
          [void][IO.Directory]::CreateDirectory($Yaz)
          # Kayıt taşındıktan sonra gelen son parça (pencere kapanırken) taşınmış dosyanın sonuna eklenir.
          $yol = if ($Bitti.ContainsKey($ad)) { $Bitti[$ad] } else { Join-Path $Yaz $ad }
          $fs = [IO.File]::Open($yol, [IO.FileMode]::Append, [IO.FileAccess]::Write, [IO.FileShare]::Read)
          try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() }
          $res.StatusCode = 200
        }
      }
    } elseif ($m -eq 'POST' -and $p -match '^bitir/(PistonKontrol-kayit-[A-Za-z0-9_-]{1,100}\.(webm|mp4))/([A-Za-z0-9_.-]{1,140}\.(webm|mp4))$') {
      # Kayıt bitti: dosya son adını alır ve sonuca göre klasörüne taşınır.
      $geciciAd = $matches[1]; $gecici = Join-Path $Yaz $geciciAd; $ad = $matches[3]
      if (-not (Izinli $req)) { $res.StatusCode = 403 }
      elseif (-not (Test-Path -LiteralPath $gecici)) { $res.StatusCode = 404 }
      else { $son = Benzersiz (SonucKlasoru $ad) $ad; Move-Item -LiteralPath $gecici -Destination $son; $Bitti[$geciciAd] = $son; $res.StatusCode = 200 }
    } elseif ($m -eq 'PUT' -and $p -match '^kayit/([A-Za-z0-9_.-]{1,140}\.(webm|mp4|csv))$') {
      # Olay kaydı (.csv) ve parça yazılamayan durumda bütün video tek seferde gelir. Yalnız video ve csv kabul edilir.
      $ad = $matches[1]
      if (-not (Izinli $req)) { $res.StatusCode = 403 }
      elseif ((BosGB) -lt 2) { $res.StatusCode = 507 }
      else {
        $fs = [IO.File]::Create((Benzersiz (SonucKlasoru $ad) $ad))
        try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() }
        $res.StatusCode = 201
      }
    } elseif ($m -eq 'GET' -or $m -eq 'HEAD') {
      if ($p -eq '') { $p = 'index.html' }
      $f = [IO.Path]::GetFullPath((Join-Path $Root $p))
      if ($f.StartsWith($Root + '\', [StringComparison]::OrdinalIgnoreCase) -and (Test-Path -LiteralPath $f -PathType Leaf)) {
        $b = [IO.File]::ReadAllBytes($f)
        $ext = [IO.Path]::GetExtension($f).ToLower()
        $res.ContentType = $(if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' })
        $res.Headers.Add('Cache-Control', 'no-cache')
        # Sayfa yalıtımı: parça tanıma birden çok çekirdek kullanabilsin (yolo.js). Program zaten dışarıdan hiçbir şey yüklemez.
        $res.Headers.Add('Cross-Origin-Opener-Policy', 'same-origin')
        $res.Headers.Add('Cross-Origin-Embedder-Policy', 'require-corp')
        $res.OutputStream.Write($b, 0, $b.Length)
      } else { $res.StatusCode = 404 }
    } else { $res.StatusCode = 404 }
  } catch { try { $ctx.Response.StatusCode = 500 } catch {} }
  try { $ctx.Response.Close() } catch {}
  if ($kapat) { $l.Stop(); break }
}
