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
- 15.12.2026 (5): kahverengi O-ring için iki el kuralı denendi ve kaldırıldı: iç teflon zor oturursa uzun süre iki elle bastırılıyor ve bu, kahverengi O-ring takışından ayrılamıyor (erken onay). Kahverengi O-ring yalnızca renkten onaylanır; görülmezse dış teflonda sıra alarmı çıkar. Kalan: yalnızca iki elden gelen kanıt (scores.hands_inner_black) sıra atlatmaz ve önceki adımdan (çevrim başından) en az 3 sn sonra sayılır. Kahverengi renk denemesi: fotoğraflarda O-ring rengi penselerden ve eldivenden net ayrılıyor; WhatsApp videolarında (3. video 23–25 sn) O-ring 1–2 nokta ve soluk, eldiven kenarı ve pense kenarlarından ayrılmıyor; kalın turuncu alanları silmek de yetmedi. Orijinal kalitede video bekleniyor.
- 15.12.2026 (6): karar (kullanıcı): "Aparat tabanı tezgahta" adımı kaldırıldı. Aparat bölümü "Piston aparat içinde" (eski adı "Piston taban üzerinde", anahtar loaded) ile başlar; tam çevrim 8, sadece aparat 4 adım. fixture.js hâlâ base skorunu üretir ama sıra onu kullanmaz.
- 15.12.2026 (7): karar (kullanıcı): "Ek aparat piston üzerinde" adımı da kaldırıldı; aparat bölümü: Piston aparat içinde → Sağa dönüş → Sola dönüş (sıra serbest). Tam çevrim 7, sadece aparat 3 adım. Dönüşler ek aparat ayrıca onaylanmadan sayılır; ilk dönüşten sonra diğer yön 6 sn içinde gelmezse "Alıştırma takipten çıktı" alarmı. Not: fixture.js dönüşü hâlâ ek aparat şablonunun hareketinden ölçüyor; el hareketiyle ölçme aparat videosu gelince yapılacak.
- 15.12.2026 (8): kahverengi dış O-ring renk + şekil ile onaylanır (rings.js brownLine): ton 4–11, doygunluk 70–200 olan nokta, iki yanında 6 nokta içinde parlak metal (doygunluk<50, parlaklık>130) varsa "oluktaki çizgi" sayılır; en büyük bağlı parça (624 boyuna göre) ≥150 nokta ise outer_black=.7 ve hands_outer_black=1 (zayıf kanıt: sırası gelince onaylar, sıra atlatmaz). Piston konumundan bağımsız, bütün karede (kenar %4 hariç) aranır; çünkü takışta piston yandan/eğik görünür ve halka bulucu onu kaçırır. Fotoğraf sonuçları: O-ring piston üzerindeyken 2–9 hepsi (171–727), O-ring yokken en çok 117; elde tutulan kahverengi O-ring (38, 44, 47) de onay verir (kullanıcı esnek olsun dedi). O-ring pistondan uzakta havada tutulurken (137, 138, 142) onay yok. Videolar (WhatsApp, 478x850) en çok 107: bu düşük kalitede kahverengi görülmüyor. Sarı raflar ton 11–13 olduğu için üst sınır 11. Bu kanıtla adım 1 sn içinde 2 karede görülünce onaylanır (diğer outer_black kanıtı 3 kare). Sıra denemesi (0,1 sn adım): 1. video 10,8 / 14,8 / 30,7 (kahverengi, gerçek takış) / 36,0 alarmsız; 3. ve 4. videoda kahverengi iz yok (eskisi gibi sıra alarmı); aparat videosunda 35,3 sn tek karelik yanlış iz, onay yok. Kare başına süre ~33–43 ms.

## Deneme

- Bilgisayarda: `python3 -m http.server 8000` → Chrome'da `http://localhost:8000` → "Video seç".
- Telefonda kamera yalnız canlı adreste (HTTPS) açılır. Yayından sonra bak: "Analiz hazır" yazıyor mu, "Alarmı dene" sesi geliyor mu, adımlar işaretleniyor mu.
