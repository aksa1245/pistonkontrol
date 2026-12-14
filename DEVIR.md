# PistonKontrol — devir notu

Bu not, projeyi sürdürecek kişinin (GitHub: **Yasoman071**) yapay zekâ asistanı için yazıldı.
Yasoman071 yazılımda yeni. Asistan: işi küçük adımlarla yap, her adımda ne yaptığını sade
Türkçeyle anlat, bir şeyi değiştirmeden önce bu notu baştan sona oku.

## 1. Proje ne?

- Telefonun kamerası piston montajını izler. Adım eksik ya da sırası yanlışsa ekranda ve sesle alarm verir.
- Tarayıcıda çalışan bir web uygulaması (PWA). Kurulum yok; telefonda link açılır, istenirse ana ekrana eklenir.
- **Sunucu yok.** Bütün görüntü işleme telefonun içinde olur. Kamera görüntüsü hiçbir yere gönderilmez. Bu kural bozulmayacak.
- Durum: pilot. Bilgisayarda (Chrome) denendi. Gerçek telefonda, özellikle iPhone/Safari'de, henüz denenmedi.

## 2. Kim, nerede?

| Ne | Nerede |
|---|---|
| Canlı site | https://pistonkontrol.vercel.app |
| Kod | Bu depo, `main` dalı |
| Yayın | `main`'e her gönderim (push) Vercel'de otomatik yayına çıkar. Vercel hesabı proje sahibinin (Eren, GitHub: aksa1245). Yasoman071'in Vercel paneline erişimi yok. |
| Proje sahibi | Eren (aksa1245). Büyük kararları o verir. |

**Yayının çıktığını nasıl anlarsın:** gönderimden 1–2 dakika sonra şunu çalıştır, `sw.js` içindeki sürümün yenisi olduğunu gör:

```
curl -s https://pistonkontrol.vercel.app/sw.js | grep VERSION
```

Sürüm 5 dakikada değişmezse yayın çıkmamıştır. Eren'e haber ver (Vercel'de yayın "BLOCKED" olmuş olabilir; bu durumda o tetikler).

## 3. Dosyalar

| Dosya | Ne yapar | Dokunma kuralı |
|---|---|---|
| `index.html` | Sayfa, düğmeler, "Saha denemesi" rehberi | Serbest |
| `style.css` | Görünüm | Serbest, ama telefonda dene |
| `app.js` | Kamera, ekran, alarm sesi, sonuçlar, CSV, service worker kaydı | Dikkatli |
| `engine.js` | Analiz motoru; ayrı bir iş parçacığında (Web Worker) çalışır | Dikkatli |
| `rings.js` | O-ring ve teflon halkalarını bulur | **Ayarlı.** Aşağıya bak |
| `fixture.js` | Alıştırma aparatını ve sağa/sola dönüşü bulur | **Ayarlı** |
| `context.js` | Sahneyi tanır (kit arabası, avadanlık) | **Ayarlı** |
| `sequence.js` | Adım sırası ve alarm mantığı | **Ayarlı** |
| `opencv.js` | Hazır OpenCV kütüphanesi (11 MB) | **Dokunma** |
| `sw.js` | İnternetsiz çalışma (service worker) | Her değişiklikte sürümü artır |
| `vercel.json` | Güvenlik başlıkları | **Dokunma** (aşağıya bak) |
| `manifest.webmanifest`, ikonlar | Ana ekrana ekleme | Serbest |

## 4. Kesin kurallar

1. **Her değişiklikte `sw.js` içindeki `VERSION`'u artır** (ör. `2026-12-13.1` → `2026-12-20.1`). Artırmazsan telefonlar eski sürümde kalır.
2. **`vercel.json`'a dokunma.** `engine.js`'nin kendi güvenlik başlığı (`'unsafe-eval'`) OpenCV için şart. Bunu bozarsan analiz motoru açılmaz ve ekranda "Analiz hazır" yazmaz.
3. **`opencv.js`'e dokunma.**
4. **Ayarlı dosyalar** (`rings.js`, `fixture.js`, `context.js`, `sequence.js`): eşikler gerçek montaj videolarıyla ayarlandı. Değiştirmen gerekirse önce eski hâliyle bir video dene, sonucu yaz; değiştir; aynı videoyla tekrar dene. Sonuç kötüleştiyse geri al.
5. **Gizlilik:** görüntüyü ya da sonucu bir sunucuya gönderen kod (`fetch`, yükleme, analiz servisi) ekleme. Şifre, anahtar, kişisel bilgi depoya koyma.
6. **Commit e-postası:** `git config user.email` kendi GitHub hesabına bağlı e-posta olsun (GitHub → Settings → Emails'teki `...@users.noreply.github.com` adresi).
7. Küçük değişikliği doğrudan `main`'e gönderebilirsin. Büyük bir işte ayrı dal aç, Eren'e göster.

## 5. Nasıl denenir

**Bilgisayarda (en kolay):**

```
cd pistonkontrol
python3 -m http.server 8000
```

Chrome'da `http://localhost:8000` aç. "Analiz hazır" yazısını bekle. "Video seç" ile kayıtlı bir montaj videosu ver ya da kamerayı başlat.
Not: bu basit sunucu `vercel.json` başlıklarını uygulamaz; yani güvenlik başlığı sorunlarını yerelde göremezsin. Son kontrolü canlı sitede yap.

**Telefonda:** kamera yalnız HTTPS'te açılır. Gönderimden sonra canlı linki telefonda aç.

**Her yayından sonra telefonda bak:**
- Kamera kutusunda "Analiz hazır" yazıyor mu?
- "Alarmı dene" sesi duyuluyor mu?
- Bir çevrim yapınca adımlar işaretleniyor mu?
- Uçak modunda sayfa yeniden açılıyor mu? ("Çevrimdışı kullanım hazır." yazısı)

## 6. Şu anki durum (13.12.2026)

- Hız alarmı: halka aşamasında saniyede 6, aparat aşamasında 7,45 karenin altında 1,5 saniye kalırsa çalar. Bu sayılar ölçümle bulundu; nedeni olmadan değiştirme.
- Halkalar videoda çok kısa görünüyor; bazen biri kaçabiliyor. Sahada O-ringi en az 1 saniye net göstermek gerekiyor.
- Sonuç CSV'sinde kare hızı, motor süresi ve cihaz bilgisi var. Sahadan gelen CSV, telefonun yetip yetmediğini gösterir.
- Denenmeyenler: gerçek Android, iPhone/Safari, iPhone sessiz anahtarı, telefon yatay tutulduğunda.

## 7. Sıradaki işler (öneri, öncelik sırasıyla)

1. iPhone (Safari) ve bir Android telefonda yukarıdaki dört kontrolü yap, sonucu Eren'e yaz.
2. Sahada 5–10 gerçek montaj çek; CSV'leri sakla.
3. Kaçan adım çıkarsa hangi videoda, hangi saniyede olduğunu not et; ayarlı dosyalara ancak bundan sonra dokun.
