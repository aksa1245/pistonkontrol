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
