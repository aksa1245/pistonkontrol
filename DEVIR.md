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
- 15.12.2026: halka eşikleri mavi tezgâh videosuna göre ayarlandı (teflon rengi turkuaz, ton 63–100; koyu contalar 1 sn içinde 3 karede görülmeli).
- 15.12.2026 (2): takılı teflon artık piston tezgâhtayken de onaylanır (eldiven şartı kalktı); dış teflonda çevrenin ~%40'ı yeterli. Beyaz U aparatının iç O-ring sanılması engellendi. Bilinen sorun: boş iç oluk gölgesi siyah O-ring sanılabiliyor (WhatsApp fotoğraf 24/96).
- 15.12.2026 (3): karar: iç siyah O-ring pistonun üzerine geldiği ilk karede onaylanır (tam oturma ve 3 kare şartı yok; operatör siyah eldiven kullanıyor). Koşul: piston görünür + iç bantta en az 20 açıda koyu iz + (piston yüzü net ya da delikte el var). İlk adımın açıklama yazısı kaldırıldı.
- 15.12.2026 (4): karar (kullanıcı): siyah eldivenle O-ring çoğu zaman görünmediği için iç O-ring, iki eldivenli el piston üzerindeyken (çevrede en az 15 açı, ayrı iki kırmızı bölge) ve teflon görünmüyorken de onaylanır. Bilinen sınırlama: kadrajda kırmızı kutu/sap gibi eşyalar varsa (aparat videosu) ya da çıplak elle tutulan boş pistonda O-ring takılmadan onay gelebilir. Denemeler: 1. video 10,8 sn, 3. video 6,8 sn, 4. video 0,5 sn (çıplak el, erken), aparat videosu 0 sn (yanlış).

## Deneme

- Bilgisayarda: `python3 -m http.server 8000` → Chrome'da `http://localhost:8000` → "Video seç".
- Telefonda kamera yalnız canlı adreste (HTTPS) açılır. Yayından sonra bak: "Analiz hazır" yazıyor mu, "Alarmı dene" sesi geliyor mu, adımlar işaretleniyor mu.
