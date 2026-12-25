# PistonKontrol — yapay zekâ asistanı için not

Bu projeyi artık **Yasoman071** geliştiriyor. Yazılımda yeni; işi küçük adımlarla yap,
ne yaptığını sade Türkçeyle anlat.

## Nasıl çalışıyor

- Telefonun kamerası piston montajını izler; adım eksik ya da sıra yanlışsa alarm verir.
- Tarayıcıda çalışan bir web uygulaması. Uzak sunucu yok; görüntü cihazın içinde işlenir, hiçbir yere gitmez. Bilgisayar sürümünde (kurulum/) yalnız aynı bilgisayarda çalışan küçük bir yardımcı (sunucu.ps1, localhost:8765) dosyaları sunar ve kayıtları masaüstüne yazar.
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
- 16.12.2026 (1): ana deneme videosu 16.17.24 (video2). Akış: 6–9 sn iç siyah O-ring, 10–16 iç teflon, 17–21 piston masada, 22–25 kahverengi O-ring, 26–33 dış teflon, 36 sonrası aparat.
  - Durağan şekil kuralı (rings.js STILL): eldivenin değmediği ve 0,5 sn kıpırdamayan şekilde ya da eli değse de 2 sn'dir yerinden kalkmamış pistonda iç siyah O-ring onaylanmaz, odak ona gitmez ("piston elde" kararı). Konum tam karede ±8 nokta ızgarasıyla izlenir. Sebep: video2'de 4,4 sn'de soldaki siyah kıvrık hortum ve arkadaki tepsi pistonu yanlış onay veriyordu. Yalnız el ölçüsüyle (inside+hold) ayırmak denendi: fotoğraflarda siyah avuç içi kırmızı sayılmadığı için doğru pistonlar da eleniyordu (26–31, ölçü 0,003–0,12), bırakıldı.
  - Otomatik odak (engine.js focus): kırmızı eldiven (r>90, r>2,2g, r>1,6b; turuncu pense dışarıda) bulunursa çevresi 1,6 kat büyütülüp ikinci Rings ile incelenir; yalnız teflon skorları (inner_green/outer_green) ve kutu alınır. Sebep: video2'de piston ~70 nokta, halka bulucu 88–110 istiyor; büyütmesiz teflon hiç görülmüyordu. Büyütülmüş görüntüden siyah O-ring alınmaz (boş oluk gölgesi erken onay veriyordu). Kare başına süre ~40 → ~60–70 ms.
  - Sıra kuralı değişti (kullanıcı kararı): atlanan adım varsa sonraki adım onaylanmaz; "Sıra kontrolü · X görüldü ama Y doğrulanmadı. Önce bu adımı tamamlayın." alarmı verilir ve atlanan adım beklenir.
  - Alarm sesi yumuşatıldı (kullanıcı isteği): 6 kare dalga bip (1760/1320 Hz) yerine 3 notalı üçgen dalga zil (988/784/988 Hz).
  - "Bulanık kamera" ayarı video2'de fark yaratmadı.
  - El hareketi ölçümü (video2): iç parçalar sırasında parmak delikte (inside 0,16–0,40), dış parçalarda değil (0,02–0,11); dış kenar ölçüsü (hold) kahverengi O-ringi dış teflondan ayırmıyor. Kahverengi O-ring video2'de koyu/siyah görünüyor (WhatsApp sıkıştırması); dış koyu bant ölçüsü 0.
  - Dış O-ring ince çizgi kuralı (rings.js lineO, zayıf kanıt): rengi kaybolmuş O-ring, elde tutulan pistonun dış kenarında ince koyu çizgi (ob≥15, n≥85, şekil≥1, sapma≤50, teflon yok). Masada duran pistonda sayılmaz. Eldiven odağından da alınır. Eski kahverengi ve kalın bant kuralları duruyor (kullanıcı: "ne kadar çeşitli onay o kadar kolay"). Sonuç (büyütmesiz, 0,1 sn): video2 tam çevrim 6,5 / 12,4 / 25,9 / 28,4; video1 10,8 / 14,8 / 30,7 / 36,0; video3 6,8 / 10,9 / sıra alarmı 27,6; video4 4,4 / 23,0 / sıra alarmı 32,4. Fotoğraflarda yeni dış O-ring onayı 21, 57, 99 (21 ve 99 masadaki piston; uygulamada durağan kuralı eler).
  - Karar (kullanıcı): elle onay düğmesi olmayacak; sistem tamamen otomatik, yalnız görüntüye bakar.
  - Uygulama içi denemede ince çizgi kaçıyordu: çizgi ~0,15 sn görünür, 10 Hz’de 1–2 kare düşer. Çok net çizgi (ob≥22, şekil≥1,1, n≥90) tek karede 1 sn hatırlanır (rings.js lineUntil). Eldiven odağında (view) durağan piston elemesi yapılmaz: operatör pistonu siyah avuçlu eldivenle sabit tuttuğunda "masada" sanılıyordu.
  - Odak (engine.js held): yeşil çerçeve eldivendeki pistondadır; eldiven yokken son pistonun yerinde kalır, ancak aynı yerde (±%25) ve aynı büyüklükte (0,75–1,33) bir aday onu günceller. Kullanıcı: bir operasyonda 3 piston var, masada birden çok piston normal.
  - Sarı hedef çerçevesi kaldırıldı (kullanıcı isteği).
  - Karar (kullanıcı): dış teflon takma bitince onaylanır, süre operatöre göre değişir. sequence.js: teflon görüldükçe beklenir; 1 sn görünmeyince son görüldüğü anla onaylanır; çevrim teflon görülürken biterse de onaylanır. Not: video2’de teflon yalnız 28,4–29,1 sn net görünüyor, sonrası el altında; asıl "bitti" işareti piston aparata konunca gelecek (aparat işinde bağlanacak).
  - Son sonuçlar (0,1 sn, büyütmesiz): video2 tam çevrim 6,5 / 12,4 / 25,5 / 29,1 (0,05 kaydırmalı da aynı); video1 10,8 / 14,8 / 30,7 / 37,2; video3 6,8 / 10,9 / sıra alarmı; video4 4,4 / 23,0 / sıra alarmı. Uygulama içinde video2: 6,5 / 12,4 / 25,5 / 28,4 (teflon kuralından önce).
  - Aparat planı (kullanıcı): odak piston ve ellerde; piston aparata yerleşene kadar pistonda, sonra ek aparat alınır, sağ-sol ya da sol-sağ alıştırma (sıra serbest, zaten öyle).
  - Odak geçişi: eldiven odağı yeni bir pistona yalnız eldiven ona değiyorsa (rings result.near≥0,2) ya da izlenenle aynı yerdeyse geçer.
  - Aparat denemesi (yarım, geri alındı): yeşil çerçeve aparat bölümünde de pistonu izlesin diye halka bulucu o bölümde de çalıştırıldı. video2’de çerçeve atladı: 45 sn arkadaki boş siyah silindir, 50 sn doğru (aparata konan piston, kullanıcı onayladı), 52–55 sn beyaz tepsi. Eldiven kırmızı olduğu için near ölçüsü eldivenin yanındaki her yuvarlakta yüksek çıkıyor. Çevre koyuluğu ölçüsü (1,1–1,35 r koyu oranı) masadaki piston (%20–31) ile aparattaki pistonu (%33) ayırmadı. Kullanıcı: ilk yerleştirme 44–47 sn başarısız, ikinci denemede (48–51) oturuyor; sonrasında el çevirme için pistonun önüne geçer. Plan: sabit endüstriyel kamerada aparat yeri bir kez tanımlanır; "piston aparat içinde" o bölgede parlak halka, dönüş o bölgedeki eldivenin açısal hareketi.
  - Sırada: aparat. video2 42–43 sn boş aparat, 44–47 piston yerleşiyor, 50–51 ek aparat, 56–57 elle dönüş. Kullanıcı: piston ölçüsü belli, aparat yeri sabit, dönüş eliyle net. fixture.js eski şablonlarıyla video2’de loaded en çok ~0,3 (onay yok).

## Deneme

- Bilgisayarda: `python3 -m http.server 8000` → Chrome'da `http://localhost:8000` → "Video seç".
- Telefonda kamera yalnız canlı adreste (HTTPS) açılır. Yayından sonra bak: "Analiz hazır" yazıyor mu, "Alarmı dene" sesi geliyor mu, adımlar işaretleniyor mu.

## 16.12.2026 (2)
- Yeni medya (01.09.47 paketi): 98 foto (1–28 aparat sahnesi; boş aparat içi karanlık, dolu aparatta siyah silindir içinde parlak halka), 01.01.12 = 16.17.24 ile aynı, 01.01.15 = 100 sn tam çevrim (halka 0–55 sn, aparat 66–100 sn).
- İki el kuralı (zayıf iç O-ring kanıtı) artık en az 1,2 sn kesintisiz sürmeli (sequence.js `hands_since`). 16.17.24'te iç O-ring 6,5 → 7,8 sn (kullanıcı: takış 8 sn).
- Sonuçlar: 16.17.24 7,8/12,4/25,5/29,1; 09.52.42 10,8/14,8/30,7/37,2; 16.13.01 8,1/10,9/sıra alarmı 27,6; 01.01.15 0,4/13,4/37,5/54,0 (0,4 operatör pistonu iki elle tutarken; teyit edilmedi).
- Fikir (kullanıcı): her O-ring, teflon ve pistonun aparata yerleştirilmesinde "bastırma" hareketi var; ek otomatik onay yolu olarak eklenebilir (henüz yazılmadı).
- Aparat (seat.js, yeni): "Piston aparat içinde" = parlak piston yüzü elipsi (çap genişliğin %25–60'ı), altında aparatın siyah duvarı (alt bant 1,15/1,35/1,6 kat ≤80), eldiven pistona değmiyor (%0,5 altı), 1,5 sn içinde aynı yerde 3 görüş. Sağ/sol = aparat yerleştikten sonra eldivenin aparat çevresindeki açısal hareketi, 3 sn içinde tek yönde 40°. Eski şablon eşleştirmesi (fixture.js) yanında durur, yüksek olan kullanılır. Pistonun gerçek dönüş açısı ölçülmez.
- Tam çevrim sonuçları: 16.17.24 → 7,8/12,4/25,5/29,1/aparat 52,0/sağ 55,7/sol 56,1, "Adımlar gözlendi". 01.01.15 → 0,4/13,4/37,5/54,0/aparat 77,6/sol 82,4/sağ 83,5, "Adımlar gözlendi".
- Bastırma hareketi ayrı onay olarak eklenmedi: elde tutulan telefonda bastırma ile tutma ayırt edilemiyor; sabit endüstriyel kamerayla yeniden değerlendirilecek.

## 16.12.2026 (3) — gece son durum
- Odak (engine.js): izlenen piston 0,5 sn içinde görüldüyse odak başka yere geçmez; yeni yere geçiş için eldiven orada 5 kare durmalı ve şekil izlenen pistonla benzer büyüklükte (0,6–1,6 kat) olmalı. Sebep: 01.01.15'te odak iki kat büyük metal buton/kablo bölgesine atlıyor, iç O-ring 0,4 sn'de yanlış onaylanıyordu. İç O-ring kanıtı yalnız odaktaki pistondan alınır (teflon ve dış adımlar odaktan bağımsız; odak şartı onlarda 16.17.24 teflonunu ve 01.01.15 dış adımlarını kaçırtıyordu).
- İki el kuralı: 1 sn içinde en az 3 kare (kesintisiz süre şartı kare zamanlamasına göre bazen tutmuyordu). "İlk 3 sn onay yok" kuralı denendi, kullanıcı istemedi, kaldırıldı.
- "Ek aparat piston üzerinde" adımı geri eklendi (sequence.js tools: loaded, cap, cw, ccw). Süre ile değil bastırma ile: eldiven pistonun ortasında (<0,25 yarıçap) ve sakin (<0,2 yarıçap/kare), 0,6 sn içinde 2 kare. Kullanıcı: yerleştirme süresi operatöre göre değişir. Dönüşler yalnız ek aparattan sonra sayılır.
- Sonuçlar (program içinde, tam çevrim): 16.17.24 → 8,6/12,4/25,5/29,1/aparat 52,0/ek aparat 56,0/sol 56,5/sağ 57,0, 8/8. 01.01.15 (arka plan) → 15,0/27,9/37,5/54,0/77,6/82,6/83,6/84,6, 8/8 (kullanıcı: iç O-ring 15 sn, ek aparat ~80 sn).
- Kare hızı: saniyede 10 kare. Kısa hareketler (bastırma) 2–5 kareye düşüyor; endüstriyel kamera + bilgisayarla 25–30 kare önerilir. Telefonda 25–30 kare ısınma ve kare atlamaya yol açar.
- (gönderim sonrası, yerel) Bastırma 0,6 sn içinde 4 kare (2 karede 01.01.15'te yerleştirme uğraşı 82,5'te ek aparat sayılıyordu). Program içinde 01.01.15: ek aparat 82,7, sağ 83,5, sol 84,5, 8/8; arka plan denemesinde ek aparat 84,1. 16.17.24 değişmedi (56,1/56,5/57,0). VERSION 2026-12-16.16, gönderilmedi.
- Dönüş (2026-12-16.19): bastırmadan sonra el art arda 3 kare ortadan ayrılınca (eldiven < %5 ya da merkez uzaklığı >= 0,3 yarıçap) dönüş sayımı başlar. Kenar şartı (0,3/0,45) 16.17.24 dönüşlerini kaçırdı. Sonuç: 16.17.24 8/8 (56,2/57,0/57,6); 01.01.15 aparat 77,5/84,1/sol 85,8/sağ 86,6 — gerçek çevirme 88–90,5, hâlâ ~1–2 sn erken (yerleştirmede bilek dönüyor). Daha fazla kare ve yakın çekimle tekrar bakılmalı.
- Otomatik kayıt (2026-12-16.20, kullanıcı isteği): canlı kamerada görüntü kaydedilir (yalnız video, ~4 Mbit/sn, webm), çevrim bitince "PistonKontrol-kayit-TARİH_SAAT-tamam/alarm.webm" olarak İndirilenler klasörüne iner. Kayıt cihazda kalır. Dosya "Video seç" ile oynatılabiliyor (denendi). Amaç: web kamerası videolarıyla kuralları ve kare hızını yeniden ayarlamak.
- 20 kare/sn denemesi geri alındı: bilgisayarda 16–20 Hz'de 16.17.24 iç O-ring 8,6→13,5, dönüşler kayboldu. Yerel yama .claude/patches/20-kare-denemesi.patch (git dışı). Yüksek hızda çekilmiş videolarla yeniden ayarlanmalı.
- Bilgisayar sürümü (2026-12-16.21, kullanıcı: fabrika bilgisayarına flaş bellekle kurulacak, internet yok): kurulum/ klasörü. paket-hazirla.ps1 -Hedef <klasör> → program\ + sunucu.ps1 + PistonKontrol.bat + BENIOKU.txt. Bat, PowerShell sunucusunu (localhost:8765) gizli başlatır ve Edge/Chrome'u --app penceresiyle açar. Sunucu canlı kayıtları PUT /kayit/<ad> ile masaüstündeki PistonKontrol-Kayitlar klasörüne yazar (soru sormadan). Sitede bu yol yoktur; orada Ayarlar > Kayıt klasörü (Chrome klasör izni) ya da İndirilenler kullanılır. Denendi: kayıt klasöre yazıldı. Bat dosyasının kendisi (pencere açma) fabrika bilgisayarında ilk kez denenecek.
- Arka plan (2026-12-16.22, kullanıcı: deneme sırasında başka program öne gelecek): bilgisayar sürümünde (port 8765) pencere arka plana geçince çevrim durmaz. Bat, Edge/Chrome'u ayrı profille (%LOCALAPPDATA%\PistonKontrol\tarayici) ve arka plan yavaşlatma kapalı (--disable-background-timer-throttling, --disable-renderer-backgrounding, --disable-backgrounding-occluded-windows) açar. Bat çalıştırıldı: pencere bu ayarlarla açıldı, sunucu yanıt verdi. Gerçek kamerayla arka plan denemesi yapılmadı.
- Kamera/hoparlör seçimi ve ışıklı uyarı (2026-12-16.23, kullanıcı): Ayarlar'da "Kamera" (deviceId, takılı değilse otomatiğe döner) ve "Hoparlör" (AudioContext.setSinkId, Chrome/Edge) listeleri; seçim localStorage'da (pk-cam, pk-spk). Listeler kamera izni verildikten sonra dolar. "Işıklı uyarı (ekran)": alarmda tam ekran kırmızı yanıp sönme + alarm metni; dokununca ya da 10 sn sonra kapanır (işitme engelli çalışanlar için). Fiziksel ikaz lambası henüz yok: donanım seçilince yerel sunucu (sunucu.ps1) üzerinden sürülmesi planlanıyor. Sahte cihazlarla ve "Alarmı dene" ile denendi; gerçek kamera/hoparlörle denenmedi.
- Işıklı kule lambası (2026-12-16.24, kullanıcı seçimi): bilgisayar sürümünde app.js lamp() → yerel sunucu GET /isik/<yesil|sari|kirmizi|kapali> → kurulum/isik.json'daki COM portuna o rengin onaltılık komut baytları yazılır. Kullanıcının isteğiyle: çevrim başlayınca söner, alarmda hemen kırmızı, alarmsız bitince yeşil; renk sonraki çevrime kadar kalır. isik.json boş (port ""), lamba modeli belli olunca üreticinin komutlarıyla doldurulacak; paket hazırlama dolu isik.json'un üzerine yazmaz. Denendi: boş ayar 503, olmayan port 500, program etkilenmiyor. Gerçek lambayla denenmedi.
- Uyarı metni (2026-12-16.25, kullanıcı): ekranda "Alarm" yerine "Operasyonu kontrol et" (tam ekran uyarı, durum başlığı, etiket, CSV sonucu); "Alarmı dene" → "Uyarıyı dene"; kayıt dosya adı sonu "alarm" → "kontrol". Kod içindeki alarm adları değişmedi.
- Uyarıdan sonra düzeltme (kullanıcı kararı 16.12.2026): program atlanan adımı beklemeye devam eder, operatör adımı yapınca kendiliğinden onaylar ve sıradan devam eder (takılı kalınmaz). Uyarı o çevrimin kaydında kalır (lamba kırmızı, dosya adı "kontrol"). Yapay çevrimle denendi: teflon 2,3 sn uyarı → O-ring 7,1 → teflon 9,6 → … → 8/8. Gerçek videoyla denenmedi.
- Şifreli elle onay (2026-12-16.26, kullanıcı isteği — "elle onay yok" kuralına bilinçli istisna): çevrim sürerken sıradaki adımın (dönüşlerde iki yönün) yanında "✓ Onayla" düğmesi; şifre girilince Sequence.manual() adımı onaylar, olay kaydına "Elle onaylandı (şifreli)" yazılır, sonraki adımdan sürülür. Şifre ilk kullanımda belirlenir (en az 4 karakter), yalnız SHA-256 özeti localStorage pk-pin; Ayarlar > Şifreyi değiştir (eski şifre gerekir). Kayıt dosya adı: uyarı varsa "kontrol", yalnız elle onay varsa "elle", yoksa "tamam". Liste sık yeniden çizildiği için tıklama pointerdown ile yakalanır. Denendi: şifre oluşturma, yanlış şifre reddi, doğru şifreyle 2 adım.
- Sıradaki piston (2026-12-16.27, kullanıcı): operatör bir operasyonda 3 piston yapar. Tam çevrimde 8/8 olunca 2 sn sonra çevrim kendiliğinden kapanır (o pistonun kaydı "...-pistonN" adıyla, lamba yeşil/kırmızı) ve kamera kapanmadan yeni çevrim başlar; etikette "Piston N". Lamba yeni pistonun ilk adımı onaylanınca söner. Yeni çevrimin ilk 5 sn'si sayılmaz (01.01.15'te bitmiş pistonun iç O-ringi 0,3 sn sonra yeni pistona yazılmıştı). "Çevrimi bitir"de hiç adımı olmayan son çevrim eksik sayılmaz, kaydı atılır, "N piston tamamlandı" yazılır. Yapay sonuçlarla 3 piston denendi (2.'de atlanan dış O-ring uyarısı ve düzeltme dahil). Piston 8/8 olmazsa (ör. adım kaçtı) geçiş olmaz: şifreli elle onayla tamamlanır.
- Odak boyu (2026-12-16.27): odak başka şekle ancak ilk yakalanan pistonun 0,7–1,4 katı büyüklükteyse geçer (önceden o anki çerçevenin 0,6–1,6 katı). 16.17.24'te 2,5–8 sn arası çerçeve 1,5 kat büyük buton/kablo bölgesine gidiyordu; artık masadaki pistonda kalıyor. Eldiven izini takip eden daha kapsamlı bir deneme (piston taşınırken çerçevenin eldivenle gitmesi) masaya bırakılan pistonu bulamadığı için geri alındı. Kullanıcı önerisi (sonraya): masadaki 3 pistona sırayla gizli numara verip takip etmek; 3 pistonun aynı anda göründüğü gerçek kayıtla ayarlanmalı.
- Yüz gizleme (2026-12-16.27, kullanıcı): tarayıcının FaceDetector'ı varsa (bilgisayar sürümünde başlatıcı --enable-experimental-web-platform-features ile açar; telefonda/sitede genelde yok) her 3 karede bir (saniyede ~3) yüz aranır; bulunan yüz %60 büyütülmüş kutuyla 1,5 sn kapalı tutulur: ekranda bulanık kutu (.faceblur), video kaydında ve son karede mozaik. Yüz bulucu varsa kayıt kameradan değil, mozaiklenmiş tuvalden (25 kare/sn, en çok 1280 piksel) alınır. Analiz motoru ham kareyi kullanır, adımlar etkilenmez. Sahte yüz bulucuyla denendi (ekran kutusu, kayıtta ve son karede mozaik); Edge'de bayrakla FaceDetector'ın açıldığı doğrulandı, gerçek yüzle denenmedi.
- Kayıt klasörleri (2026-12-16.28, kullanıcı): bilgisayar sürümünde sunucu.ps1 kaydı dosya adındaki sonuca göre PistonKontrol-Kayitlar altında Tamam / Kontrol / Elle-Onay klasörüne yazar (uyarı varsa Kontrol öncelikli). Sahte PUT ile denendi.
- Olay kaydı dosyası (2026-12-16.29, kullanıcı): bilgisayar sürümünde her video kaydının yanına aynı adla .csv (Video saniyesi; Kamera saniyesi; Tür; Olay; son satır Sonuç) PUT ile yazılır, aynı sonuç klasörüne düşer. Boş son çevrimde yazılmaz. 8765'te sahte kamerayla denendi.
- Veri kaybı önlemleri (2026-12-16.30, kullanıcı: her görüntü kayda girsin): adımı olmayan son çevrim artık silinmez ("bos-pistonN", ana klasör; lamba ve uyarı yok); kayıt 10 dakikada bir "parca" olarak yazılıp yeniden başlar (bellek dolmasın); kayıt sürerken pencere kapatılırsa beforeunload onayı. 8765'te denendi (bos-piston2 video+csv yazıldı, kapatma onayı çıktı); 10 dk bölme süresi beklenerek denenmedi.

## 20.12.2026 — kurulum denemesi ve 5 ajanlı inceleme

- Kurulum bu bilgisayarda sahte kamerayla denendi: sorunsuz, istekler yalnız localhost. Tam rapor: masaüstü PistonKontrol\INCELEME-RAPORU-2026-12-20.md (3 hakem: doğruluk 5,5 · kurulum 6 · algılama 4 /10).
- ÖNEMLİ BULGU: "Video seç" modu videoyu 0,65 hızda oynatır; şimdiye kadarki bütün 8/8 sonuçlar ağır çekimdeydi. Aynı video (16.17.24) canlı sahte kamerada bir denemede 1/8, bir denemede 8/8 verdi: hangi karelerin yakalandığına bağlı. İç O-ring "iki el, 1 sn'de 3 kare" kuralı kırılgan. Ayarlar artık 1x hızda / sahte kamerayla da sınanmalı (sahte kamera: video blob URL ile oynatılıp captureStream; sunucudan akışla oynatılırsa tek iş parçacıklı sunucu takılır).
- Bekleyen algılama işleri (web kamerası kayıtlarıyla): teflon kanıtı odaktan bağımsız ve tek karede onay (masadaki bitmiş piston 2./3. pistonda yanlış onay verebilir); kahverengi çizgi tüm karede; kare sayısıyla kurallar (saniyeye çevrilmeli); çalışma bölgesi + 1-2-3 yuva; pozlama/beyaz denge.
- Yapılan düzeltmeler (2026-12-20.1):
  - seat.js: cs.get(i) Mat'i siliniyor (her karede bellek sızıntısı vardı).
  - engine.js: kare işleme hatası 'frameerror' olarak bildirilir, motor durmaz. app.js: kare atlanır (olay kaydına not), üst üste 10 hatada motor kapatılıp en çok 3 kez kendiliğinden yeniden yüklenir.
  - sequence.js manual(): elle onaylanan dönüş last_turn'ü ayarlar (önceden hemen "takipten çıktı" alarmı).
  - app.js: stats()/pushResult() tek yerde; piston no ve gerçek Hz sonuçlarda (cycleT0). Kayıt adı tek yerde: recLabel(outcome()) → her zaman "-pistonN". Video, piston bittiği karede biterse pendingEnd kontrol edilir.
  - Kayıt 2 sn'de bir POST /ekle/<geçici ad> ile _yaziliyor klasörüne eklenir; bitince POST /bitir/<geçici>/<son ad> sonuç klasörüne taşır. Pencere kapanırken /bitir hemen (keepalive) gönderilir; geç gelen parça taşınmış dosyaya eklenir. Sunucu açılışta _yaziliyor'da kalanları "-yarim" adıyla kayıt klasörüne koyar (oynatılabildiği denendi). Parça CSV'sinde yalnız o parçanın olayları. Yüz gizlemeli kaydın tuval izi kayıt bitince kapatılır.
  - sunucu.ps1: başka bilgisayardan gelen istek 403 (IsLocal); yazma isteklerinde Origin yalnız localhost:8765; lamba artık POST; PUT yalnız .webm/.mp4/.csv; aynı adın üzerine yazılmaz (-2); statik dosya kontrolü ayırıcıyla; disk koruması: boş yer 20 GB altına inince en eski video+csv silinir (silinen-kayitlar.txt), 2 GB altında yazma 507; /kayit-durum kök klasörü ve boş yeri bildirir; /kapat.
  - baslat.ps1 (yeni) + PistonKontrol.bat: başka klasörden açılmış eski sunucuyu kapatır, sunucu hazır olana kadar bekler (20 sn), hata olursa Türkçe uyarı penceresi, disk 20 GB altındaysa uyarı, Edge/Chrome'u her yerde arar. Betikler UTF-8 BOM'lu olmalı (PowerShell 5.1).
  - Elle onay şifresi: en az 6 hane, kolay şifreler reddedilir, PBKDF2 + rastgele tuz ("v2:tuz:özet"; eski SHA-256 biçimi okunur), 5 yanlışta 5 dk kilit (localStorage pk-pin-fail / pk-pin-lock), yanlış denemeler olay kaydına.
  - Yüz gizleme çalışmazsa ekranda uyarı + olay kaydında not + CSV'de not.
- Denendi: başlatıcı eski USB sunucusunu kapatıp yenisini açtı (3,6 sn); güvenlik (yabancı Origin 403, .bat 404, yol aşımı 403; başka bilgisayardan erişim ikinci PC olmadığı için denenmedi); canlı kayıt parçalı yazma, Tamam/Kontrol taşıma, CSV; sunucu zorla kapatılınca "yarim" kurtarma; pencere kapanırken kayıt <1 sn kayıpla taşındı; şifre kuralları ve kilit; elle dönüş; kare hatası ve motorun yeniden başlaması; disk temizliği (en eskiden başlayarak); video2 "Video seç" 8/8 aynı saniyeler (8,6/12,4/25,5/29,1/52,0/56,2/57,0/57,6).

## 20.12.2026 (akşam) — gerçek web kamerası denemesi
- Bilgisayar sürümünde telefon yazıları gizlendi ("Telefonu dik tutun" yatay web kamerasında sürekli çıkıyordu); başlık, rehber, ayarlar ve uyarılar bilgisayara göre (body.pc).
- Yüz gizleme: Windows Edge'de FaceDetector yok ("Face Detection not implemented"). Programın kendi yüz bulucusu: yuz.js (ayrı işçi, OpenCV FaceDetectorYN + yuz-modeli.onnx = YuNet 2023mar, MIT, YUZ-MODELI-LICENSE.txt). Gerçek kamerada 20/20 ve 98/98 kare yüz buldu, boş odada yanlış yüz yok.
- Hızlı harekette yüz açılıyordu (kullanıcı): yüz 320 piksele küçültülmüş karede her analiz karesinde aranır (~58 ms), kutu son iki bulgu arasındaki kayma kadar büyür. Kullanıcı yeni kayıtta yüzün kapalı kaldığını onayladı.
- Dış teflon en az 0,5 sn (1 sn içinde ≥3 kare, ilk–son ≥0,5 sn). İç teflona uygulanmadı: video2/3'te gerçek iç teflon 0,2 sn ya da tek kare görünüyor, kural onu hiç onaylatmadı. Karşılaştırma: dört videonun kare skorları kaydedilip eski/yeni Sequence ile yeniden oynatıldı; dış teflon onayları aynı, sıra uyarıları ≤0,4 sn geç.
- Bu PC'deki test kamerası 640x480 30 fps; arkadaki pencere görüntüyü beyazlatıyor.

## 21.12.2026 — fabrikadaki ilk deneme (sabit üst web kamerası)
- Kamera tezgâha yukarıdan bakıyor, 1280x720. Sol üstte siyah mat (pistonun konduğu yer, pense ve tepsi), alt ortada aparat, sağda mavi tezgâh ve beyaz U tutucu. Kayıtlar USB'de E:\PistonKontrol-Kayitlar\Kontrol (program kayıtları + Windows Kamera uygulamasıyla çekilen WIN_*.mp4 ve fotoğraflar).
- Programın 40 çevriminin hepsi 2–12 sn'de "Kamera bağlantısı kesildi" ile bitti (bir kısmı kamera elde/yerleştirilirken). Düzeltme: kamera koparsa çevrim bitmez, 1,5 sn arayla 8 kez yeniden açılır, takip sürer, kayıt "parca" olarak bölünür (app.js camLost). Ayrıca kayıt VP8, başlatıcıdan --enable-experimental-web-platform-features kaldırıldı.
- Mevcut algılama bu kamerada çalışmıyor: WIN_14_31_01 (tam operasyon, 1x) içinde piston hiç bulunmadı (kutu yok); dış teflon 0,1 sn'den itibaren sürekli "görüldü" (mavi tezgâh/genel mavi renk kayması) → ilk saniyede sıra uyarısı. Kullanıcının "2. saniyede operasyon atlandı" dediği bu.
- Renk ölçümü (14_31_01): teflon B-R 24–31, doygunluk 0,11–0,18; alüminyum B-R 15–17, doygunluk 0,07; mavi tepsi B-R 46; zemin B-R 19. Görüntü genel olarak maviye kaymış, soluk → renk tek başına yetmez; pistona göre yerel karşılaştırma ya da kamera ayarı (beyaz dengesi/doygunluk sabit) gerekli.
- Operasyon akışı (14_31_01): 3 sn piston matta, 6–21 iç parçalar (eller delikte), 24–25 piston matta, 27–54 dış parçalar (piston elde eğik), 57–63 piston aparata, 69–72 ek aparat, 75–81 çevirme, 84–90 çıkarma. Turkuaz iç teflon 13,5–16,5 iç kenarda, dış teflon 39 sn dış kenarda görülüyor.
- Yüz gizleme: 14:13:57 kaydında kamera eldeyken alttan ve eğik görünen yüz kapanmadı (YuNet eğik/ters yüzde zayıf).

### Üstten kamera modülü (ust.js, 2026-12-21.2)
- Ayarlar → "Kamera yerleşimi": Üstten (varsayılan, bilgisayar) / Önden-elde. Üstten seçiliyse motor eski rings/fixture/seat algılamasını çalıştırmaz; yalnız ust.js aparat adımlarını (loaded, cap, cw, ccw) üretir ve kapsam "Sadece aparat" yapılır.
- Aparat yuvası Hough ile bulunur (görüntünün alt %42'si; matta duran piston daha yukarıda). Yuva merkezinden parlaklık profili: APARAT (boş), PISTON (ortası koyu + parlak geniş halka), EL (kırmızı eldiven >%6), DUZ (ek aparat/boş taban).
- Piston aparatta = 0,4 sn kesintisiz PISTON. Ek aparat = piston görüldükten sonra 1,5 sn piston yüzü kapalı. Dönüş = ek aparat varken eldiven ekseninin yuva merkezine göre ≥30° bir yöne, sonra diğer yöne dönmesi (iki ardışık kare). Ek aparat bir kez görülünce aparat 1 sn boş kalana kadar yeni yerleşme sayılmaz.
- Ölçüm (WIN 14_31, 14_33, 14_34, 14_35, 14_36; tek tek kare, 10 Hz): 5 videonun hepsinde piston aparatta → ek aparat → sağa → sola sırası bulundu. 14_31: 68,2 / 74,6 / 75,9 / 77,1 sn (kullanıcı: piston 63–67, ek aparat 73–75, dönüş 75–77).
- O-ring/teflon bu açıdan çözülemedi: piston matta düzken oluklar üstten görünmüyor (radyal profil 3/25/57 sn aynı); eldeyken eğik pistonda iç teflon tam çözünürlükte ince mavi çizgi (B−R 27–43, doygunluk .17–.24; alüminyum B−R 12–19, .06–.09) ama 624 px karede kayboluyor, eldiven manşeti ve tepsi de mavi. Öneriler: açık renk zemin, kameranın beyaz dengesini sabitlemek, halkalar için ikinci (önden) kamera.

### Teflon ve eldiven (2026-12-21.2, aynı gün devamı)
- Kullanıcı: "teflon kritik; yarın yeşil ya da siyah eldiven olabilir; gerekirse birden fazla kural koy".
- Yeni kapsam "Teflon ve aparat" (sequence.js mode `top`): iç teflon → dış teflon → piston aparatta → ek aparat → sağa/sola. Üstten kamerada varsayılan. O-ringler bu kamerada görülemiyor (kullanıcıya söylendi).
- app.js teflon beklenirken matın bölgesini (genişlik %30–80, yükseklik üst %85) kameranın kendi çözünürlüğünde `hi` olarak motora gönderir; kayda girmez.
- ust.js `teflon()` kuralları (14_31 ve 14_33 karelerinden ölçüldü): turkuaz piksel (B/R 1,28–1,8, G/R 1,1–1,45, doyg. ≥ .15) → son 4 sn'nin 3'ünde aynı yerde olan sabit turkuaz atılır (tepsi kenarı, tepside/matta duran yedek teflonlar) → bağlı parçaya çember (≥50°, sapma ≤ %15) → iç teflon: yarıçap < 60 px, alüminyum yayın dışında (≥ .5), renk gücü B/R ≥ 1,45 ve doyg. ≥ .31 (delik pahı yansıması 1,35–1,39 / .26–.28) → dış teflon: ≥1100 px, yayın 35 px yakınında alüminyum ≥ .55 (yedek/elde tutulan teflon ≤ .47), iç teflondan 5 sn sonra → 1,5 sn içinde 2 kare. Aparat yuvası çevresi ve aparat boşaldıktan sonraki 6 sn sayılmaz (bitmiş pistonun teflonları).
- Eldiven: el = doygunluk ≥ .4 renkli piksel (kırmızı/yeşil/mavi fark etmez). Siyah eldiven için dönüş ekseninde piston aparattayken alınan gri referanstan > 45 koyulaşma da el sayılır (yalnız ek aparat takılıyken).

### Teflon kuralları sıkılaştırıldı (2026-12-22.1)
Kullanıcı 14_33'ü saniye saniye anlattı: çevrim başında (2–4 sn) yedek teflonlar ve O-ringler masaya bırakılıyor.
Dış teflon için kurallar (hepsi birlikte):
- Hareket: yay merkezi son 1 sn'de ≥ 2 adayda > 8 px oynamalı (masada duran teflon ≤ 7 px).
- Yakın alüminyum: yayın 3–12 px yanında piston kenarı, o+ii ≥ .34 (masaya pistonun yanına bırakılan teflon .26–.31).
- Ön kanıt: çevrimde iç teflon doğrulanmadan dış teflon için 2,5 sn içinde 1,2 sn'ye yayılmış ≥ 5 isabet.
- Sıra bağlamı: iç teflonun İLK doğrulanmasından sonraki 5 sn dış sayılmaz (son iç isabeti değil; takılı iç teflon sonra da görünür).
- Dış teflon kanıtı 0,8 sn tutulur.
- Sabitlik öğrenmesi 1 sn'de kalır (0,5 sn denendi: elde sabit tutulan iç teflonu da sabit saydı).
- 2 sn'den eski anlıklar atılır (yeni çevrimde eski harita kullanılmaz).
Ek aparat:
- Ancak piston 1 sn kesintisiz açık göründükten sonra sayılır (siyah eldivenle bastırma ek aparat sanılıyordu).
- 0,3 sn'lik PISTON titreşimi sayacı bozmaz.
Hakem ajanın bulduğu düzeltmeler:
- Yapı elemanı Mat sızıntısı giderildi.
- next() ek aparat göstergesini kapatıyor.
- Dijital yakınlaştırmada piksel ölçeği hi.cam (kamera genişliği) ile hesaplanıyor.
Sonuç (5 video, 0,1 sn adım, "Teflon ve aparat"):

| Eldiven | Sonuç |
|---|---|
| Kırmızı | 5/5 videoda 6/6 adım sırasıyla bulundu, yanlış uyarı yok |
| Yeşil benzetimi | 2/2 tam |
| Siyah benzetimi | 14_31 tam; 14_33'te sağa dönüş kaçtı |

Benzetim kırmızı pikselleri düz siyaha boyuyor; gerçek siyah eldivenle tekrar denenmeli.
O-ringler üstten kamerada ayırt edilemiyor: siyah O-ring siyah matta, kahverengi O-ring mavi renk kaymasında.
Araştırma ajanının önerisi: pistonun kutupsal açılımı, alüminyuma göre beyaz dengesi, masa envanteri. Sonraki iş.

### O-ringler hareketle doğrulanıyor (2026-12-22.2)
Kullanıcı kararı: O-ringler ilk takma hareketinde okey alabilir; hiçbir adım kontrol dışı kalmayacak.
- Üstten kamerada O-ring parça olarak ayırt edilemedi. Fotoğraflarda görünüyor, videoda değil; denenen yöntemler: ince koyu çizgi, ince kahverengi çizgi, eldeki piston alanı.
- "Üstten kamera (8 adım)" kapsamı. ust.js hareketli alüminyumu sayar: 3 anlıktan sabit alüminyum haritası çıkar, masadaki pistonlar dışlanır.
- İç O-ring: öğrenmeden 2 sn sonra, iç teflondan önce eldeki piston toplam 2 sn işlenmeli.
- Dış O-ring: iç teflonun ilk doğrulanmasından ≥ 3 sn sonra, bırakma (≥ 0,8 sn) + 1,5 sn işleme gerekir. Bırakma görülmezse iç teflondan 8 sn sonra 5 sn işleme yeter.
- Kanıt hands_* olarak gider, sıra uyarısı doğurmaz. Ekranda "· hareketle", kayıtta "(hareketle doğrulandı)" yazılır.

Sonuç (0,1 sn adım):

| Eldiven | Sonuç |
|---|---|
| Kırmızı | 5/5 videoda 8/8, uyarı yok |
| Yeşil benzetimi | 2/2 tam |
| Siyah benzetimi | 14_31 tam; 14_33'te sağa dönüş kaçtı |

- İç O-ring 6,3–6,5. saniyede onaylanıyor (anlatım: 6–10).
- Gerçek programda 14_33 8/8 oldu; yeni piston kendiliğinden başladı.
- Sonraki iş: O-ringi parça olarak tanımak (halka/elips şekli). 110 fotoğraf adımlara ayrıldı: 008–016 siyah O-ring, 044–055 kahverengi.

## Üstten kamera: odak, ölçek, O-ring süreleri (2026-12-22.4 – 22.6)
- **Yeşil odak karesi eldeki pistonda** (kullanıcı defalarca söyledi: "odak hep eldeki pistonda; renge değil şekle bak, masa düz, piston yuvarlak").
  - `ust.js pistonFind`: 5 Hz, yarım boyutlu görüntüde Hough dairesi (yarıçap = aparat yuvasının 0,75–1,35 katı).
  - Bir dairenin piston sayılması için: halkası metal, ortası koyu delik, içinde hareket eden metal (yakında ≥ %8; ilk bulmada ve uzak geçişte ≥ %15). Son 10 sn'de aynı yerde sık görülen daireler sabit sayılır: tepsi yuvarlağı, tutucular, matta duran pistonlar.
  - Piston 2 sn görülmezse kare gizlenir. Piston aparata girince kare aparattaki pistona geçer, aparat boşalınca sıfırlanır.
  - `engine.js`: üstten kamerada kare yalnız ust.js'ten gelir.
  - `app.js`: tam çözünürlüklü kare, piston aparata girene kadar gönderilir.
- **Kamera yeri ve uzaklığı değişebilir.**
  - Yuva 20–110 px aralığında aranır. Önce alt ortada, 3 sn bulunamazsa görüntünün alt %75'inde.
  - Yeni yer ancak profil "APARAT" okununca kilitlenir.
  - Ölçek `k = r/37`, ±%30 ölü bant ve yapışkan: kilitlenince sabit kalır, yalnız 10 ardışık farklı ölçümde değişir. Aynı kamerada r 34–43 oynuyor; ölü bant olmayınca 14_34 ve 14_35 3/8'e düşüyordu.
  - Denendi: 1,4 kat yakın, 0,7 kat uzak, kaymış, eğik.
- **O-ring onayları.**
  - İç O-ring: 3,5 sn işleme.
  - Dış O-ring: iç teflondan en az 3 sn sonra 1,5 sn güçlü takma hareketi (hareketli metal ≥ 25000). Yedek kural: 14 sn ve 10 sn tutuş.
  - Ölçülen: 14_31 24 sn, 14_33 23,2 sn (kullanıcının anlatımında takma 23–29 sn).
  - **Sınır:** O-ring görülmüyor, yalnız hareket görülüyor; O-ring atlanıp teflon takılırsa uyarı gelmeyebilir. "Atlanmış O-ring" videosu gerekli.
- **Diğer değişiklikler.**
  - Ekranda büyük uyarı varsayılan kapalı (`pk-flash2`); ışık kulesi kullanılacak.
  - `sunucu.ps1` program açıkken bilgisayarı ve ekranı uyutmaz (`SetThreadExecutionState`).
- **Açık kalanlar** (denetim ajanı):
  - Görüntü 4 sn kesilirse kayıt kendiliğinden biter.
  - Adım kaçarsa sonraki piston kendiliğinden başlamaz.
  - Siyah eldiven gerçek videoyla denenmedi.
  - Kamera kimliği değişirse ada göre eşleme yapılmıyor.

## Gerçek programda doğrulama, gece çalışması (2026-12-22.7 – 22.15)
- **Önemli ders:** test düzeneği (`_olcum.html`, videoyu 0,1 sn adımla atlatarak) gerçek programla aynı sonucu vermiyordu. Düzenekte 8/8 olan
  14_34 ve 14_35 gerçek programda 3/8 ve 1/8 kaldı. Gerçek program videoyu 0,65 hızda oynatır, kareler ~0,12 sn aralıkla ve düzensiz gelir;
  sınırdaki eşikler (teflon büyüklüğü, doygunluk, "hareket" şartı, sabitlik anlıkları) turdan tura farklı sonuç verir.
  **Bundan sonra karar yalnız gerçek programda verilir.**
- **Doğrulama düzeni:** gerçek program videoyu oynatırken saniyede bir kare (yeşil kare çizili) yalnız bu bilgisayardaki geçici bir alıcıya
  yazıldı; ajanlar kareleri tek tek inceleyip her parçanın gerçek takılma anını ve yeşil karenin yerini çıkardı. Ürüne girmedi.
- **Gerçek takılma anları (ajan, ±1–2 sn):**
  - 14_31: iç O-ring 6, iç teflon 14, dış O-ring 27, dış teflon 37, aparat 63, ek aparat 73. Aparat tezgâha ancak 60. sn'de konuyor.
  - 14_33: 5–8, 13, 23, 31–32, 43, 51.
  - 14_34: 7, 11–12, 19, 28, 35, 40–41.
  - 14_35: 7, 13, 22–23 (belirsiz), 28–29, 34, 40.
  - 14_36: 7, 13, 24–25, 35–36, 46, 51.
  - `_w6` (6. video): montaj yok; kamera kaymış, eldiven kahverengi, pistonlar yalnız taşınıyor. Hiçbir adım onaylanmamalı.
- **Değişiklikler (`ust.js`):**
  - Teflon yeşil karedeki pistonun üstündeyse hareket şartı yok, eşikler biraz gevşek. Eldeki pistonun içi sabitlik haritasından muaf;
    operatör pistonu sabit tutunca teflon "sabit" sayılıp kaçıyordu.
  - İç O-ring onaylandıktan sonra iç teflon için hareket şartı yok. Dış O-ring onaylandıktan sonra dış teflon büyüklük eşiği 1100 → 850.
  - İç O-ring 4,5 sn işleme ve yalnız piston son 3 sn içinde daire olarak görülmüşse sayılır; 6. videodaki yanlış onay böyle kalktı.
    Teflon gelirse ve 2 sn işleme varsa O-ring o anda onaylanır; tek kaçırma bütün çevrimi sıra uyarısıyla düşürmez.
  - Dış O-ring: güçlü takma hareketi başladıktan 3 sn sonra; dış teflon gelirse en geç onunla.
  - **Denenip geri alınanlar:**
    - "Yan pistonda ince turkuaz bant = dış teflon": elde tutulan takılmamış teflonu takılı sandı.
    - "Hareketli metal kümesi ile odak": kare beyaz tutucuya ve mavi tezgâha gidiyordu.
    - "O-ring için aparat görülmüş olsun": 14_31'de aparat 60. sn'de geldiği için iç O-ringi engelledi.
  - **Yeşil kare:**
    - Daire görünmezken pistonun görünüşüyle izlenir. Eşleşme ≥ .65; görüntü 1,5 sn kıpırdamazsa ya da 5 sn daire doğrulanmazsa bırakılır.
    - Aparat boşken gizli; piston aparata konurken aparattaki pistona geçer.
- **Değişiklikler (`app.js`):**
  - Yakınlaştırmada kayda ekranda görünen bölge girer; yüz yalnız orada aranıyordu.
  - Analiz anlık takılınca kamera canlıysa kayıt ve çevrim kesilmez.
  - `__TDBG` yalnız geliştirici ölçümü içindir: motor `{kind:'dbg'}` alınca açılır, normalde kapalıdır.
- **Uyku:** bilgisayarın prizdeyken uyku/hazırda bekletme süresi 0 yapıldı (`powercfg`, kullanıcı istedi).
- **Son durum (2026-12-22.18, sabah 04:50):** gerçek programda üst üste iki tam turda 5 montaj videosu 8/8 aldı; sıra uyarısı yok.
  6. videoda (montaj yok) hiçbir adım onaylanmadı. Son turdaki onay saatleri (gerçek takılma anı parantezde):
  - 14_31: 10,2 (6) · 14,4 (14) · 27,1 (27) · 37,1 (37) · 66,6 (63) · 74,5 (73) · 75,1 / 76,2
  - 14_33: 9,8 (5–8) · 13,4 (13) · 26,2 (23) · 34,1 (31–32) · 42,9 (43) · 52,6 (51) · 53,5 / 56,2
  - 14_34: 9,0 (7) · 11,2 (11–12) · 22,7 (19) · 31,0 (28) · 35,1 (35) · 41,4 (40–41) · 42,4 / 45,7
  - 14_35: 10,2 (7) · 18,1 (13) · 28,5 (22–23?) · 29,9 (28–29) · 34,6 (34) · 40,9 (40) · 41,3 / 41,9
  - 14_36: 10,3 (7) · 13,8 (13) · 28,0 (24–25) · 34,8 (35–36) · 47,1 (46) · 51,8 (51) · 52,4 / 53,4
- Kalan bilinen sınırlar:
  - İç O-ring ~3 sn geç onaylanıyor (hareket süresiyle; O-ring kendisi görülmüyor). O-ring atlanırsa uyarı gelmeyebilir.
  - 14_35'te iç teflon ~5 sn geç.
  - Piston eğik/yan ve görüntünün üst kenarında tutulurken yeşil kare gizleniyor (video başına 4–30 sn).
    Yanlış nesneye gitme video başına 1–3 sn'ye indi.
  - İç O-ring süresi yalnız piston görüntünün yatay %15–80 bölgesindeyken sayılır. Kamera çok kayarsa bu sınır gözden geçirilmeli.
  - 1–2 sn: piston aparattan çıkınca kare boş aparatta kalabiliyor.

## YOLO ile O-ring ve teflon görme (2026-12-23.1)

- **Neden:** fabrika denemesinde (22.12) siyah ve kahverengi O-ring hareket kuralıyla erken onaylandı. Kullanıcı YOLO istedi.
- **Dosyalar:** `yolo.js` (ayrı işçi), `yolo/oring.onnx` (YOLOX-tiny 0.3.0, Apache 2.0, kendi karelerimizle eğitildi),
  `yolo/ort.js` + `ort-yardimci.js` + `ort.wasm` (ONNX Runtime Web 1.31.1, MIT; asıl adları `ort.wasm.min.js`,
  `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm`). Programdaki OpenCV aynı modeli ~11 sn'de çalıştırıyor, bu yüzden ayrı.
- **Akış:** `app.js` `lookYolo`: sırada O-ring varken yeşil karenin çevresinden 360×305 px (1280'e göre) → 416×352 kesit.
  Aynı anda tek bakış; geliştirme bilgisayarında ~0,22 sn. Sonuç `engine.js` → `ust.js` `yolo()`.
- **Sınıflar:** 0 siyah O-ring, 1 kahverengi O-ring, 2 piston. Girdi BGR 0–255; çıktı ham (ızgara çözümü `yolo.js`'te).
- **Onay kuralı:** O-ring kutusunun pistonla örtüşen payı. Siyah: güven ≥ .5, pay ≥ .6, 3 bakış, 1,5 sn. Kahve: pay ≥ .7; 3 bakış ≥ .55 (biri ≥ .72, 0,5 sn) ya da 2 bakış ≥ .75 (0,3 sn).
  Eşikler beş videodan seçildi. Yedek: yalnız hareketle onay YOLO çalışırken 8 sn'ye gecikir; YOLO yüklenmezse eski kurallar.
- **Teflonlar (ayrı model, `yolo/teflon.onnx`):** renk kuralı delikten görünen mavi tepsiyi iç teflon sanıp teflon ortada yokken onay
  veriyordu (14_34 9,4 sn, 14_36 9,9 sn). Sınıflar: 0 iç turkuaz, 1 dış turkuaz, 2 piston. Sıradaki adıma göre tek model çalışır
  (`YOLO_ADIM`). İç: güven ≥ .5, pay ≥ .8; dış: ≥ .6, ≥ .6; art arda 3 bakış (≥ 0,4 sn) ya da son 5'in 4'ü, en az ikisi ≥ .75. Teflon yalnız kendinden önceki O-ring onaylanınca sayılır.
  Renk kuralı yedektir: ilk renk kanıtından 8 sn (iç) / 6 sn (dış) sonra hâlâ görünüyorsa. YOLO hiç yüklenmediyse eski renk kuralı aynen.
  Dış teflon onayı: teflon 1 sn görünmeyince ya da YOLO 4 sn boyunca piston üzerinde görünce (`sequence.js`).
- **Dönüşler (22.12.2026):** ara sıra kaçan dönüş (14_34, 7/8) eski sürümde de vardı; sebep düşük kare hızı. Ardışık iki karenin birinde ≥ 30°,
  diğerinde ≥ 20° yeter; kareler seyrekse adım sınırı 65°; `app.js` ek aparat ve dönüşte kareyi 2 kat sık gönderir.
- **Teflon eğitiminin püf noktası:** (eğitimde 21.12 14:38 fotoğraflarından 39 kare de var) O-ring takılan, çıplak piston ve teflon ele gelmeden önceki boş piston (delikten mavi tezgâh görünen) kareleri "teflon yok" örneği olarak şart; onlarsız model O-ringi teflon sandı.
- **YOLO'nun bakış yeri (`app.js`: `yoloKareGeldi`, `yoloMerkez`, `yoloSec`):**
  - Masada en az 3 piston var. Hiç oynamayan piston yedek sayılır (`yoloPark`: 0,8 sn'de 3 piksel ya da 3 sn'de 8 piksel) ve seçilmez.
  - Yeşil kare yedeğe ya da izlenen pistondan 150 pikselden uzağa atlarsa YOLO ona uymaz. Yedeklerin yeri `ust.js`'e de gider, yeşil kare oraya konmaz.
  - Piston kaybolursa son yerleri ve çevresi sırayla taranır (`ara`). Tarama bakışında piston yoksa o bakış "parça görülmedi" sayılmaz.
  - Süre sınırları son bakışın süresine (`yoloSn`), piksel sınırları kamera genişliğine göre ölçeklenir.
- **Piston değişimi (`ust.js`):** yeni çevrimin ilk 5 sn'sinde ve aparat boşaldıktan sonraki 6 sn'de onay verilmez, o sırada görülenler atılır
  ve süre bitince yeniden sayılır. Yoksa hızlı takılan O-ring "onaylandı" sayılıp hiç bildirilmiyor, çevrim kilitleniyordu.
- **Duran piston (`yoloDuruyor`):** yeri 2–12 sn önceki görüntüyle aynıysa (320×180 gri, fark ≤ 5) yedektir. Ölçüm: eldeki ≥ 9,5, yedek 1–7.
- **İç teflon ek yolları (`tefSaw`):** son 7 bakışın 5'i ya da 6 sn'de 5 net bakış. Renk kuralı sırası gelmeden hemen sayılmaz (iç 4 sn, dış 6 sn sürmeli).
- **O-ring kanıtı** piston değişene kadar gönderilir. **Uzak/yakın kamera:** yuva 3 sn tanınamazsa ölçülen ölçekle de denenir (`kAra`).
- **Hep üstte (2026-12-23.2):** `baslat.ps1` pencereyi açınca gizli `kurulum/ustte.ps1` çalışır; saniyede bir pencereyi en üste alır (odağı almaz), ilk
  açılışta sağ yarıya yerleştirir (`%LOCALAPPDATA%\PistonKontrol\ustte.txt` varsa yerleştirmez), pencere kapanınca biter.
- **Kare hızı alarmı** üstten kamerada 2 kare/sn altında verilir (3 idi); 2,2 kat yavaş denemede bütün adımlar doğru çıktı.
- **YOLO çökerse** eski kurallar devreye girer, 5 sn sonra yeniden açılır (en çok 3 kez).
- **Aparat yuvası (`ust.js` `calOne`):** yuva tanınana kadar 0,5 sn'de bir ölçülür, son ölçümün çevresindeki 3 tutarlı ölçüm yeter
  (14_31'de aparat 59. sn'de konuyor; bir oynatmada piston girmeden tanınamadı, 4/8'de kaldı).
- **Atlanan operasyon (2026-12-24.2, kullanıcı: "operasyon atladığımızda programımız uyarı vermiyor"):** fabrika kayıtları 13_23–13_26'da siyah
  O-ring atlandı; program onu "hareketle" ya da "teflon göründü, demek ki takıldı" kuralıyla onaylıyordu, YOLO da iç teflonu siyah O-ring sanıyordu.
  - **Ayırıcı (`yolo/ayirici.onnx`, 2,7 MB):** her bakışta eldeki pistonun 224x224 kesitine bakıp o an takılanı söyler (hiçbiri, siyah, iç teflon,
    kahverengi, dış teflon). `yolo.js` piston kutusuna ekler, `app.js` `ay` olarak iletir, `ust.js` `ayBak/ayGor/ayBaskin/tefAy` kullanır.
  - Ayırıcı varken O-ring yalnız görülünce onaylanır; hareketle ve varsayımla onay kapalıdır. Ayırıcı yüklenmezse eski kurallar aynen sürer.
  - **Uyarılar (`sequence.js`):** sırası gelmemiş parça 1,2 sn boyunca görülürse (`atla_*`); eksik parçayla aparata konunca (`eksik_aparat`, aparat o çevrimde
    önce boş görülmüşse); ek aparat/dönüş yapılmadan aparattan çıkınca (`erken_cikti`). Atlanan adım görülene kadar sonraki adıma geçilmez.
  - **Geriye bakış (`atlandi`, `birikti`):** uyarıdan önce bekleyen parça son bakışlarda gerçekten görülmüş mü diye bakılır (en az 3 net bakış, kahverengide 4; 1,2 sn);
    görülmüşse uyarı yerine onay verilir. Ölçüm: atlanan parçada 0–2, takılan parçada 5–41 net bakış. Uyarı bir kez çaldıysa geriye bakış kapanır.
    Yalnız bir önceki parçanın 3. net bakışından sonrası sayılır (`sonra`): 14_33'te siyah takılırken gelen iki anlık "kahverengi" benzetmesi, atlanan
    kahverengiyi uyarısız onaylatıyordu. 254 normal montajda bu sınır hiçbir onayı kaybettirmedi.
  - Dış teflon da geriye bakışla onaylanır (`kesin_outer_green`): piston aparata konunca, teflonu iki model de görmüşse. Kahverengi onayında ayırıcı
    ortalaması ≥ .7 istenir (22.12 14_03: YOLO tek başına 20 sn erken onaylıyordu).
  - **Erken onay (kullanıcı: "erken onaylara özellikle dikkat et"):** teflonun ilk onayı için son bakışların en az yarısı net olmalı ve 2 net bakış
    gerekir (`tefNet`; 22.12 14_08'de iç teflon ele alınmadan 5 sn önce onaylanmıştı). Kahverengi yalnız sarkarken onaylanmaz: halkanın yuvaya
    oturduğu en az bir bakış istenir (`oturdu`: kutu örtüşmesi ≥ .55; sarkarken .1–.5, oturunca .6–.98). Yalnız ayırıcıyla onay 9 bakış / 4,5 sn sürer.
    Siyah için ek yol (`siyahNet`): O-ring modeli siyahı 4 sn'de 3 kez ≥ .7 görmüş, aynı sürede bakan teflon modeli hiçbir şey görmemişse onaylanır
    (14_31'de ayırıcı siyahla iç teflonu karıştırıyor). Bütün kayıtlarda 0 yanlış; atlama kayıtlarında teflon modeli teflonu hep görüyor.
  - **Odak kayması (23.12 13_12: kare 2 sn eldiven ve beyaz tutucuda; 13_13: 2 sn yandaki yedekte):** iki yönlü düzeltme.
    `app.js` `yoloBos`: karenin yerinde piston yoksa bir bakış karede, bir bakış pistonun son görüldüğü yerde yapılır; kare yeni yere geçtiyse önce oraya.
    `ust.js` `yerBak`: YOLO'nun elde gördüğü piston iki bakış üst üste kareden 1,2 yarıçap uzakta, yeri değişiyor ve içinde metal hareket ediyorsa,
    karenin kendi yeri de durgunsa kare ona taşınır. YOLO'yu koşulsuz izletmek denendi, kötüydü (14_36'da kare yedeğe gitti, iç teflon kaçtı).
    `app.js` `yoloHic`: izlenen piston en az iki bakıştır yerinde duruyor (20 piksel pay) ve ayırıcı "hiçbiri" diyorsa (puan toplamı ≥ 1,1) o masadaki yedektir, kare başka yerdeyse kareye
    dönülür (13_13 17. sn, 14_36 12. sn). İzlenen piston yedek çıkınca yeri geçmişten silinir, ilk arama başka yerde yapılır.
    Geniş bakış (iki kat uzaktan bütün masa) 24.12'de denendi, GERİ ALINDI: yakın bakışların yerini yedi, 22.12 14_12'de dış teflon iki kez kaçtı.
  - **Uyarı her yeni parçada yeniden çalar** (`order_<beklenen>_<takılan>`) ve yalnız gerçekten atlananları yazar: `takilan`, ayırıcının geriye
    bakışta takıldığını gördüğü `gor_<parça>` ile doldurulur (13_24'te kahverengi takılmış, yalnız siyah atlanmıştı).
  - **Ek aparat yeniden aranır (`capCyc`, `dondu`):** elle bastırma ek aparat sanılıp piston yeniden açık görünürse ve hiç dönüş sayılmadıysa
    (22.12 14_12); yoksa gerçek ek aparatla yapılan dönüşler sayılmıyordu.
  - **Denemeler:** gerçek atlama 4 kayıt (13_23–13_26), videodan bölüm kesilerek 13 atlama (iç teflon, kahverengi, dış teflon, siyah, ek aparat, dönüş).
    Eldivensiz çalışma hedef değildir (kullanıcı kararı 23.12.2026).
  - **24.2 son deneme turu:** 19 tam montaj 8/8, 57 halka onayının hiçbiri erken değil; eldiven, açı, yakınlık 17/17. Atlama ve yanlış parça: 228 denemenin
    210'u temiz. Kalan 18'in 17'si düzenekten (22.12'nin 202 numaralı kaydında gerçekten ikinci takış var; kesilen parça sonradan pistonda görünüyor; aparat kesikten sonra
    1–2 sn görünüyor). Gerçek hata 1: 14_35'te iç teflonun yerine dış teflon takılınca iç teflon onaylandı (kahverengi eksik diye kırmızı uyarı zaten çalmıştı).
    Siyaha boyanmış eldivende 14_34'te sağa dönüş 3 sn erken. Dönüş 6 sn içinde tamamlanmazsa çevrim kilitleniyordu (24.3'te giderildi).
  - **Erken onay nasıl denetlenir:** her kayıtta parçanın pistona ilk oturduğu an görüntüden okunur (`D:\PistonYOLO\is\gercek.json`), program gerçek
    hızda oynatılır, onay anları `erken.py` ile karşılaştırılır; onay çevresindeki 12 kare de şerit olarak kaydedilir. "8/8" tek başına yetmez.
    Ayırıcı her kayıtta o kaydı hiç görmemiş haliyle denenir.
  - **Dönüş ölçümü yeniden yazıldı (24.12, `elKutup`/`donAci`):** eski eksen yöntemi fabrika kamerasında (soluk renkler) dönüşleri kaçırıyor, bazen çevirmeden
    önce ya da ters yönde onaylıyordu (22.12 14_05, 23.12 13_27). Şimdi yuvanın çevresi kutupsal açılıp önceki kareye göre kaç derece kaydığı bulunur; 1,6 sn'de
    aynı yöne en az 2 adımda 36° gerekir. **Renge bakmaz:** el, el yokken alınan referanstan farklı görünen yerdir. İlk hâli doygun renge bakıyordu ve siyah
    eldivende bütün dönüşleri kaçırıyordu (eldiven denemesi yakaladı; dönüşte bir şey değişirse `_cesit` denemesi mutlaka koşulmalı). Elin kapladığı yer bir adımda
    %15'ten çok değişirse (el geliyor ya da çekiliyor) sayım baştan başlar; dönüşlerin toplam oturma kazancı ≥ .08 olmalı.
    Denendi, GERİ ALINDI: ek aparat çıkarken 24–36° arasında kalan öbür yönü de saymak. Kaçan dönüşü 36'dan 16'ya indiriyor (yaklaşık 1890 denemede) ama
    atlanan yönü yanlış onaylama oranını %8,3'ten %11,3'e çıkarıyor (`donus_yar20.py`). Bilinen sınır: bir yön hiç yapılmazsa el hareketi 14_35, 14_34,
    203 ve 209 numaralı denemelerde bazen o yön sayılabiliyor; çok hızlı çevirme de bazen kaçıp uyarı veriyor.
  - `tefKesin` (ust.js): teflon kameraya yalnız 1–2 sn göründüyse iki çok emin bakış (ayırıcı ≥ .97, YOLO ≥ .5, parça pistonun üstünde) yeter; onay iç
    teflonda 1,2 sn, dış teflonda 2,5 sn bekletilir. Kayıtlı 100'den çok oynatmada 0 erken onay.
  - Sırasız parça şüphesinde (ayırıcı ≥ .7; daha düşüğü 14_31'de siyahın bakışlarını yarıya indirip kaçırttı) sonraki bakış o parçanın modeliyle yapılır (`yoloKusku`). Kurallar kare sayısına değil süreye bağlıdır.
  - Şifreyle elle onay artık `ust.js`'e de bildirilir (`onay`); önce sonraki parça hiç aranmıyordu.
- **Kaçan çevirmeden sonra kilitlenme giderildi (2026-12-24.3):** ilk dönüşten sonra ek aparat 6 sn görülmeyince `frozen` oluyor, eksik yöne sonradan çevrilse de
  sayılmıyor, sonraki pistonlar da izlenmiyordu (108-111-107 denemesi). Kural "uyarı ver, atlanan adım görülene kadar bekle" olduğu için:
  - `sequence.js`: üstten kamerada `frozen` yok; uyarı aynen çalar, eksik yön görülünce çevrim sürer. Telefon kiplerinde eskisi gibi kilitlenir.
  - `ust.js`: `yon` sayılan yönleri tutar (1 sağa, 2 sola). Yalnız bir yön sayıldıysa ek aparat yeniden aranır; bunun için ek aparat çıktıktan sonra piston 1 sn açık
    görülmelidir (`clearSeen`), pistonu çıkaran el ek aparat sanılmasın.
  - `onceki_eksik_*`: eksik dönüşle bırakılan pistondan en az 15 sn sonra aparata yeni piston konursa uyarı yeniden çalar. Bilinen sonuç: eksik yön yeni pistonun
    çevrilmesiyle tamamlanır, o yeni pistonun halkaları denetlenmez; çevrim "kontrol" olarak kaydedilir, üçüncü piston normal izlenir.
  - Denemeler (`kilit.py`, planlar `is_kil1/2/3.txt`; `_sira.html` 13 yapay olay): geri koyma 17/17, piston çıkmadan yeniden takma 16/17 (114'te piston 1 sn'den kısa açık),
    fabrikadaki gerçek art arda 10 piston 10/10. Bir yönü kesilen denemelerde yanlış sayılanlar ilk geçişte, çoğu kesik anındaki sıçramadan; yeni aramadan gelen yanlış yok
    (205'te 91–94. sn'de operatör aparatı gerçekten yeniden takıp çeviriyor).
  - 24.3 tam deneme turu: 19 tam montaj 8/8, 57 halka onayının hiçbiri erken ya da geç değil; eldiven, açı, yakınlık 17/17; yavaş bilgisayar 4/4, çok yavaş 4/4;
    kesmeyle atlama 13/13 uyarı; 40 kısa kayıtta yanlış onay yok; atlama ve yanlış parça 228 denemenin 209'u temiz, 19'u düzenek kaynaklı (parça gerçekte pistonda ya da
    aparat kesikten sonra 1–2 sn görünüyor). 14_35'teki iç/dış teflon karışması bu turda çıkmadı ama giderilmedi. Fabrikada henüz denenmedi.
  - Bilinen sınır: aynı videolar çok kez oynatılınca (üç pencere birden) yaklaşık 110 oynatmanın 3'ünde bir parça geç ya da hiç görülmedi (14_36 iç teflon, 22.12 14_12
    kahverengi ve dış teflon). Yeni piston, öncekinin aparattan çıkmasından sonraki 6 sn içinde siyah O-ring takılarak başlarsa siyah görülmeyebilir (107-207 birleştirmesi).
- **3-4-1-2 sırası ve hızlı operatör (2026-12-25.2, kullanıcı 24.12.2026):** "3. adımdan başladı, 4'ü yaptı, sonra 1 ve 2'yi yaptı; bu şekilde olursa okey verelim, 3 yapmadan
  4'e atlarsa ya da 1 yapmadan 2 yaparsa vermeyelim. Kritik olan içeride kalan O-ringlerin atlanması; teflonlar dışarıdan bakınca fark ediliyor."
  - Kabul edilen yalnız iki sıra var: 1-2-3-4 ve 3-4-1-2. `sequence.js`: `sira` normalde `steps`; `ust.js` `distan` verince ve hiç halka onaylanmamışken `distan` dizisine
    geçer, sonra değişmez. `ust.js` `distanAc()`: ilk görülen parça kahverengi ise ve siyah ya da iç teflon hiç görülmediyse açılır. Dış teflon takılana kadar siyah aranmaz
    (`disAt`). `atlandiDis()` bu sıranın uyarılarıdır.
  - `vek()`: bu sırada dış teflon pistonda takılı olduğu için ayırıcı siyah/iç teflon takılırken "dış teflon" diyor; dış teflon çıkarılıp olasılıklar yeniden oranlanır.
  - **Hız:** (1) `teflonCore` her pikselde OpenCV alıcılarını çağırıyordu: kare başına 172 → 27 ms, sonuç aynı. (2) YOLO bakışı 4 çekirdeğe bölünür (`numThreads`); bunun için
    `sunucu.ps1` COOP/COEP başlıkları verir. Tek pencerede bakış ~260 → ~90 ms. Sitede ve telefonda yalıtım yok, eskisi gibi tek çekirdek. (3) Bakış bitince yenisi hemen başlar
    (`yoloArdi`, en sık 0,11 sn; bakış 160 ms'yi geçerse kapalı).
  - Kurallar bakış sayısına değil süreye bağlıdır: `ara` ölçülen gerçek bakış aralığıdır. `tefSaw`, `birikti`, `ayGor` bunu kullanır; yeni kural yazarken sayı tek başına kullanılmamalı.
  - **Hızlı takma:** 24.12 11_45 kaydında kahverengi 1,2 sn görünüyor. `kahveHizli()`: dış teflondan önceki 6 sn'de ≥ .85 en az 3 bakış. Ölçüm: kahverengi atlanan 56 denemede bu
    hep 0 ya da 1. Siyah için `ayGor(1, 6, 2.3, .88)` tek başına yeter (siyah atlanan 95 denemede hiç çıkmadı).
  - **Eldeki pistonu seçme (`app.js`):** ilk 10 sn'de yerinden oynamayan piston 0,45 sn'de yedek sayılır; elin arkasında kutusu büyüyen yedek (`ortuk`) seçilmez; üzerine parça
    takılan piston (`takma` ≥ .7) önceliklidir; piston kaybolunca ellerin çalıştığı yere bakılır (`yoloHareket`), sabit noktalar ikinci sıradadır.
  - **Aparat:** aparatta görülen piston, aparat boşalana kadar aparatta sayılır (`kondu`). Dört halka onaylıysa 0,28 sn açık görünmesi yeter. Piston 1 sn'den kısa açık kaldıysa ek
    aparat ancak gerçek bir dönüş ölçülünce onaylanır (`adayFrom`); yalnız elle bastırmak onay vermez.
  - **Dış teflon** kesin görüldü ve 1 sn'dir bakılmıyorsa hemen onaylanır (`bitti_outer_green`); eskiden 4 sn daha bekleniyor, bu arada aparat ve dönüşler kaçıyordu.
  - Yeni çevrimin ilk 5–6 sn'sinde yalnız teflon bakışları atılır; O-ring bakışları saklanır (biten pistonda O-ring takılıyor görünmez).
    Yeni pistona O-ring takıldığı net görülünce (≥ .85 en az 3 bakış, ≥ 0,25 sn) sonraki teflon bakışları da saklanır ve bekleme 5. saniyede biter (`susT`). Yoksa hemen
    3-4-1-2 ile başlanan pistonun dış teflonu kaçıyordu. Ölçüm: biten pistonda 44 geçişte en çok 1 net O-ring bakışı, yeni pistonda en az 5.
  - **Gerçek süre şartı:** hızlanınca "n bakış" kuralları 3 kat çabuk doluyor ve erken onay çıkıyordu (203 iç teflon 4,5 sn erken). `ay` kaydının 4. alanı o bakışın kapladığı
    gerçek süredir (`pay`), `sureT()` toplar. İç teflon için ≥ .8 bakışların toplamı ≥ 0,75 sn (`net8`), `birikti` için ≥ 1,2 sn, siyah için ≥ 0,9 sn (`siyahNet`), kahverengi
    için O-ringin pistona gerçekten oturduğu görülmeli (`oturdu`).
  - **Aparatın ortasındaki piston:** `yolo()` içinde `apar`: YOLO'nun gördüğü piston aparat merkezine 0,028 × genişlikten yakınsa o bakış halka kanıtı sayılmaz. Piston
    bastırılırken gelen "siyah" ve "dış teflon" benzetmeleri atlanan parçayı onaylatıyordu (203, 1, 3, 5). Ölçüm (`apar_olc.py`, `apar_olc2.py`; 700'den çok oynatma): gerçek
    takma o noktada hiç olmuyor. Pistonu aparatın üstünde havada tutmak etkilenmez, çünkü merkezden kayıktır.
  - **Kahverengi için emin bakış şartı (`kahveEmin`):** ayırıcı en az 3 kez ≥ .85 demeden (bakış seyrekse 2 kez, toplam ≥ 0,6 sn) kahverengi hiçbir yoldan onaylanmaz. Çıplak
    piston 4 sn elde yan tutulunca boş oluk .65–.80 ile kahverengi sanılıyor; YOLO da 9 sn arayla iki kez yanılınca atlanan O-ring uyarısız onaylanmıştı (deneme wK5).
    Ölçüm (`kah_olc2.py`): 207 gerçek takmada onay anına kadar en az 3 (206'sında 4+) emin bakış, o yanlış onayda 1.
  - **Renkle teflon onayı** ayırıcı varken tamamen kapalı: yaklaşık 900 teflon onayının hiçbirinde gerekmedi, verdiği iki onay yanlıştı (204: piston elde konuşurken iç teflon dış teflon
    sayıldı). Ayırıcı yüklenemezse eski yedek kural sürer.
  - **Kayıt klasörü:** program açıkken `PistonKontrol-Kayitlar` taşınınca `_yaziliyor` klasörü kayboluyor, video yazılamıyordu (24.12 öğleden sonraki 8 kaydın yalnız tablosu var).
    `sunucu.ps1` klasörü yeniden açar. Kayıt tablosunun sonuna "Hız" satırı eklendi: fabrika bilgisayarında bir bakışın kaç ms sürdüğü buradan okunur.
  - **Sonuçlar (25.12.2026; videoyu hiç görmemiş yedek modellerle, gerçek programda):**
    - .2 sürümü, 59 deneme: 19 normal video 8/8, 57 onayın 55'i zamanında (14_31 siyah 0,7 sn, 14_32 kahverengi 0,3 sn erken), geç ve eksik yok. Eldiven/uzaklık/açı (`kb*`, `ks*`) 8/8.
      Art arda pistonlar, gerçek atlama kayıtları (110–113) ve kahverengisi atlanan denemeler doğru.
    - .1 sürümü, 120 sıra ve 228 atlama denemesi: .2'nin tek farkı kahverengi onayını zorlaştırması olduğu için bütünü yeniden çalıştırılmadı.
    - Kırmızı kalan satırlar denemenin kendisinden: kesme, parça zaten pistondayken ya da takılırken yapılıyor (103 iç teflon, 114 ve 204 dış teflon, 3 kahverengi; 1'de piston o anda
      aparatta). 202'de video içinde ikinci bir montaj var.
  - **Bilinen sınırlar:**
    - Tek elle çok hızlı çevirme (24.12 11_45): yaklaşık 13 oynatmanın 5'inde bir yön ya da ek aparat kaçar, uyarı çalar; yanlış onay olmaz. Denenip geri alınanlar: `d21b.py`, `d21c.py`.
    - Bilgisayar yaklaşık 3 kat yavaşsa 24.12'deki iki çok hızlı montajda parçalar kaçar ve boş yere uyarı çalar; normal hızdaki montajlar etkilenmez.
    - Program, tezgâhta duran pistonu tanımadan (açılıştan sonraki ilk 1–4 sn) montaja başlanırsa ilk O-ring kaçabilir (402'nin 8 oynatmasının 1'i).
    - Çevirmenin bir yönü hiç yapılmazsa yaklaşık %8 yanlış onay olabilir.
- **Eğitim verisi ve betikler** geliştirme bilgisayarında: `YOLO-Veri` ve `D:\PistonYOLO\is` (`yakin.py` eğitir, `cevir_yakin.py` çevirir). Depoya konmaz.
