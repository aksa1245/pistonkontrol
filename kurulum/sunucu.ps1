# PistonKontrol bilgisayar sürümü: programı bu bilgisayarda http://localhost:8765/ adresinde açar.
# İnternet ve kurulum gerekmez (Windows'taki PowerShell yeterli). Yalnız bu bilgisayardan erişilebilir.
# Canlı kamera kayıtları masaüstündeki "PistonKontrol-Kayitlar" klasörüne yazılır; hiçbir yere gönderilmez.
param([int]$Port = 8765)
$Root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'program'))
$Kayit = Join-Path ([Environment]::GetFolderPath('Desktop')) 'PistonKontrol-Kayitlar'
New-Item -ItemType Directory -Force $Kayit | Out-Null
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.json'='application/json'; '.webmanifest'='application/manifest+json'; '.png'='image/png'; '.svg'='image/svg+xml'; '.txt'='text/plain; charset=utf-8'; '.mp4'='video/mp4'; '.webm'='video/webm' }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
try { $l.Start() } catch { exit 0 }   # Zaten çalışıyorsa ikinci kopya kapanır.
while ($l.IsListening) {
  $ctx = $l.GetContext()
  try {
    $req = $ctx.Request; $res = $ctx.Response
    $p = [Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart('/')
    if ($p -eq 'kayit-durum') {
      # Program bu adresle kayıt klasörünün hazır olduğunu öğrenir.
      $b = [Text.Encoding]::UTF8.GetBytes('{"klasor":"PistonKontrol-Kayitlar"}')
      $res.ContentType = 'application/json'; $res.OutputStream.Write($b, 0, $b.Length)
    } elseif ($p -match '^isik/(yesil|sari|kirmizi|kapali)$') {
      # Işıklı kule lambası: isik.json'daki COM portuna o rengin komut baytları yazılır.
      # Dosya yoksa ya da port boşsa lamba kapalı sayılır (503); program bunu sessizce geçer.
      $renk = $matches[1]; $res.StatusCode = 503
      $ayarDosyasi = Join-Path $PSScriptRoot 'isik.json'
      if (Test-Path $ayarDosyasi) {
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
    } elseif ($req.HttpMethod -eq 'PUT' -and $p -match '^kayit/([A-Za-z0-9_.-]{1,120})$') {
      # Kullanici (16.12.2026): kayitlar sonuca gore ayri klasorlere: Tamam, Kontrol (uyari olan), Elle-Onay (sifreli elle onay).
      $ad = $matches[1]
      $alt = if ($ad -match '-elle(-piston\d+)?\.') { 'Elle-Onay' } elseif ($ad -match '-kontrol(-piston\d+)?\.') { 'Kontrol' } elseif ($ad -match '-tamam(-piston\d+)?\.') { 'Tamam' } else { '' }
      $hedef = if ($alt) { Join-Path $Kayit $alt } else { $Kayit }
      New-Item -ItemType Directory -Force -Path $hedef | Out-Null
      $fs = [IO.File]::Create((Join-Path $hedef $ad))
      try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() }
      $res.StatusCode = 201
    } else {
      if ($p -eq '') { $p = 'index.html' }
      $f = [IO.Path]::GetFullPath((Join-Path $Root $p))
      if ($f.StartsWith($Root) -and (Test-Path $f -PathType Leaf)) {
        $b = [IO.File]::ReadAllBytes($f)
        $ext = [IO.Path]::GetExtension($f).ToLower()
        $res.ContentType = $(if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' })
        $res.Headers.Add('Cache-Control', 'no-cache')
        $res.OutputStream.Write($b, 0, $b.Length)
      } else { $res.StatusCode = 404 }
    }
  } catch { try { $ctx.Response.StatusCode = 500 } catch {} }
  try { $ctx.Response.Close() } catch {}
}
