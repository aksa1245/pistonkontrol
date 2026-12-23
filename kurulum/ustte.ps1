# PistonKontrol penceresini diğer programların üstünde tutar (kullanıcı 23.12.2026: "başka bir programla birlikte çalışacak, her zaman üstte").
# baslat.ps1 gizli olarak açar; pencere kapanınca kendiliğinden biter. Odağı almaz: diğer programda yazı yazılırken araya girmez.
# Simge durumuna küçültülen pencere öyle kalır. İlk kullanımda pencere ekranın sağ yarısına yerleşir (öbür program da görünsün);
# sonrasında kullanıcının verdiği yer ve boyuta dokunulmaz. Geri dönmek için: ustte.ps1 dosyasını silin.
$tek = New-Object Threading.Mutex($false, 'PistonKontrol-ustte')
try { if (-not $tek.WaitOne(0)) { exit 0 } } catch [Threading.AbandonedMutexException] {}
Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Diagnostics;
public static class PkUst {
  delegate bool Geri(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Geri g, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr sonra, int x, int y, int w, int b, uint f);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int n);
  public static IntPtr Bul() {
    IntPtr r = IntPtr.Zero;
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h)) return true;
      var s = new StringBuilder(300); GetWindowText(h, s, 300); string t = s.ToString();
      if (!t.StartsWith("PistonKontrol") || t.Contains("Edge") || t.Contains("Chrome")) return true;
      uint p; GetWindowThreadProcessId(h, out p);
      try { string a = Process.GetProcessById((int)p).ProcessName.ToLowerInvariant(); if (a != "msedge" && a != "chrome") return true; } catch { return true; }
      r = h; return false;
    }, IntPtr.Zero);
    return r;
  }
  // HWND_TOPMOST; boyut, yer ve odak değişmez.
  public static void Ustte(IntPtr h) { SetWindowPos(h, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x4000); }
  public static void Yerlestir(IntPtr h, int x, int y, int w, int b) { ShowWindow(h, 9); SetWindowPos(h, new IntPtr(-1), x, y, w, b, 0x0010); }
}
'@
$iz = Join-Path $env:LOCALAPPDATA 'PistonKontrol\ustte.txt'
$yok = 0; $gorulen = $false
while ($true) {
  $h = [PkUst]::Bul()
  if ($h -eq [IntPtr]::Zero) { $yok++; if ($yok -gt $(if ($gorulen) { 10 } else { 60 })) { break } }
  else {
    $yok = 0
    if (-not $gorulen) {
      $gorulen = $true
      if (-not (Test-Path -LiteralPath $iz)) {
        Start-Sleep -Milliseconds 1200
        $a = [Windows.Forms.Screen]::FromHandle($h).WorkingArea; $w = [int]($a.Width / 2)
        [PkUst]::Yerlestir($h, $a.Right - $w, $a.Top, $w, $a.Height)
        try { New-Item -ItemType Directory -Force (Split-Path $iz) | Out-Null; Set-Content -LiteralPath $iz 'ilk yerlestirme yapildi' } catch {}
      }
    }
    if (-not [PkUst]::IsIconic($h)) { [PkUst]::Ustte($h) }
  }
  Start-Sleep -Milliseconds 1000
}
