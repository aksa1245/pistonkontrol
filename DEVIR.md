# PistonKontrol — yapay zekâ asistanı için not

Bu projeyi artık **Yasoman071** geliştiriyor. Yazılımda yeni; işi küçük adımlarla yap,
ne yaptığını sade Türkçeyle anlat.

## Nasıl çalışıyor

- Telefonun kamerası piston montajını izler; adım eksik ya da sıra yanlışsa alarm verir.
- Tarayıcıda çalışan bir web uygulaması. Sunucu yok; görüntü telefonun içinde işlenir, hiçbir yere gitmez.
- Canlı adres: https://pistonkontrol.vercel.app

## Yayın: hiçbir şeyle uğraşma

- Değişikliği `main`'e gönder (push). 1–2 dakika sonra site **kendiliğinden** güncellenir.
- Onay, panel, ayar yok. Depo herkese açık olduğu için Vercel her gönderimi yayınlar.
- Yayının çıktığını görmek istersen: `curl -s https://pistonkontrol.vercel.app/sw.js | grep VERSION`

## Dört kural

1. **Her değişiklikte `sw.js` içindeki `VERSION`'u artır.** Artırmazsan telefonlar eski sürümde kalır.
2. **`vercel.json` ve `opencv.js`'e dokunma.** `engine.js`'nin güvenlik ayarı OpenCV için şart; bozulursa ekranda "Analiz hazır" yazmaz.
3. **Görüntüyü hiçbir sunucuya gönderme** (`fetch`, yükleme, dış servis ekleme).
4. **Depo herkese açık:** şifre, anahtar, kişisel bilgi, montaj videosu koyma.

## Dosyalar

- `index.html`, `style.css`: sayfa ve görünüm.
- `app.js`: kamera, ekran, alarm sesi, sonuçlar.
- `engine.js`: analiz motoru.
- `rings.js`, `fixture.js`, `context.js`, `sequence.js`: algılama. Eşikler gerçek videolarla ayarlandı; değiştirmeden önce ve sonra aynı videoyla dene.

## Deneme

- Bilgisayarda: `python3 -m http.server 8000` → Chrome'da `http://localhost:8000` → "Video seç".
- Telefonda kamera yalnız canlı adreste (HTTPS) açılır. Yayından sonra bak: "Analiz hazır" yazıyor mu, "Alarmı dene" sesi geliyor mu, adımlar işaretleniyor mu.
