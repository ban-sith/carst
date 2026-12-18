# Carst

Anime tarzı gece şehrinde, internet üzerinden oynanan 3D kart yarışı. Kurulum yok, sunucu yok: oda sahibinin tarayıcısı oyunu yürütür, diğerleri oda koduyla bağlanır.

## Nasıl oynanır

- **Sür:** Ok tuşları veya WASD. Telefonda ekrandaki düğmeler (gaz otomatik).
- **Fren:** Aşağı ok / S. Viraja girmeden frenle.
- **Balçık:** Boşluk. Vurduğun kişi birkaç saniye yavaşlar.
- **Korna:** H.
- **Pervaneler:** Pistte dönen pervaneler var; kanada değen kart paramparça olur. Rakibine yandan ya da arkadan vurup onu pervaneye itebilirsin: vuran hızını korur, vurulan savrulur.
- **Yanlama ve turbo:** Virajda direksiyonu kırıp frene dokununca arka atılır ve kart yan yan kayar. Gaz açıkken geniş, gazı kesince dar döner. Yanlamayı duvara değmeden uzun tutup direksiyonu bırakınca turbo alırsın (mavi kıvılcım: turbo, pembe kıvılcım: süper turbo).
- **Rüzgar gölgesi:** Birinin tam arkasında gidince hava seni çeker, hızlanıp yanından geçebilirsin.
- **Kusursuz kalkış:** Işıklar yeşile dönmeden hemen önce gaza basan roket gibi kalkar; erkenden basılı tutan patinaj yapar.
- **En hızlı tur:** Her tur bitince süresi ekrana yazılır; sol üstte en iyi turun, yarış sonunda herkesin en iyi turu görünür. Yıldızlı olan yarışın en hızlı turudur.
- **Kazalar:** Parçalar çarpmanın geldiği yönden kopar, bariyerlerden seker, tekerler kendi başına yuvarlanıp gider; kopan parçalar bir süre yolda kalır ve üstünden geçen onları tekmeler. Sert çarpınca parçalar kopar. Çok sert çarparsan kart komple dağılır, sürücü direksiyonla yerde kayar, sonra parçalar geri toplanır. Hasarlı kart yavaşlamaz, sadece komik görünür.
- **Ezilme:** Kartlar birbirine değince gerçekten değdikleri yerden itişir; parça kopmayan tokuşmalarda bile kart yediği taraftan ezilir. Yandan yiyen şasi yamulur, önden ya da arkadan yiyen akordeon gibi kısalır, tekerler içe yatar, egzoz baca gibi dikilir. Ezik kart hız kaybetmez, yarış sonuna kadar öyle gezer.
- **Her kartın hikayesi:** Her darbe kartta kendi izini bırakır. Sana çarpanın boyası değdiği yerde kalır, sert vuruş çizer, bariyer siyah lastik izi bırakır, pervane kesik ve yanık bırakır. İzler tam darbenin geldiği yerde olur, herkesin ekranında aynı görünür; yarış sonunda iki kart asla aynı olmaz.
- **Kerbler ve kaçış alanları:** Sert virajların içinde kabartmalı kerb var, üstünden geçen kart hafifçe yatar. Virajın dışında kum ya da çim kaçış alanı olur: bariyere yapışmazsın ama yol tutuşu ve hız düşer.
- **Görsel ayrıntılar:** Hafif yağmur yağar, uzakta şimşek çakar; ıslak yolda arka tekerler su serpintisi kaldırır. Sert frende fren diski kızarır, gazdan ayak çekince egzoz alev tükürür, turboda ekrandan hız çizgileri geçer. Kartların farı yola vurur. Ana düzlükte seyircili tribün ve pit, virajlardan önce bayraklı görevliler, düzlüklerde reklam panoları var; başlangıcın ilerisinde pistin üstünden monoray geçer.

Pist yaklaşık 1,1 km, bir tur bir dakika kadar sürer: uzun düzlük sonunda firkete, hızlı S'ler, iki şikan, karusel ve yılan gibi kıvrılan iç bölüm. Menüden araç numaranı (0-99) ve plaka rengini seçebilirsin.

Sağ üstteki **Grafik** düğmesi otomatikte durursa oyun takıldığını fark edince görüntüyü kendiliğinden sadeleştirir (parlamayı kapatır, çözünürlüğü düşürür); elle yüksek, hızlı ya da en hızlı da seçilebilir.

Oyun kasıyorsa **F3**'e bas: sol altta kare hızı, çözünürlük ve tarayıcının kullandığı ekran kartı yazar. "EKRAN KARTI KULLANILMIYOR" yazıyorsa Chrome'da Ayarlar > Sistem > "Kullanılabilir olduğunda grafik hızlandırmayı kullan" seçeneğini açıp Chrome'u yeniden başlat.

## Kardeşlerle oynamak için internete koymak (GitHub Pages)

1. github.com'da **New repository** ile `carst` adında, **Public** bir depo aç.
2. Depo sayfasında **Add file → Upload files** de. Bu klasördeki `index.html`, `style.css` dosyalarını, `js`, `audio` ve `models` klasörlerini sürükleyip bırak, **Commit changes** de. (İstersen eski 2D sürüm için `2d` klasörünü de ekle.)
3. **Settings → Pages** sayfasına git. "Branch" olarak `main` ve `/ (root)` seç, **Save** de.
4. Bir iki dakika sonra oyun şu adreste açılır: `https://KULLANICI-ADIN.github.io/carst/`

## Oyun kurmak

1. Adresi aç, ismini yaz, kartını seç, **Oda kur** de.
2. **Davet bağlantısını kopyala** ile bağlantıyı kardeşlerine gönder. Bağlantıyı açan kişinin oda kodu hazır gelir, **Katıl** demesi yeter.
3. Herkes **Hazırım** deyince tur sayısını seç ve **Yarışı başlat**.

Oda sahibi yarış boyunca oyun sekmesini açık ve önde tutmalı. Sekme arka plana alınırsa tarayıcı oyunu yavaşlatır ve herkes için takılır.

## Dosyalar

- `index.html`, `style.css`, `js/` — 3D oyun
- `relay/` — aktarma sunucusu (Cloudflare Worker). İki oyuncu birbirine doğrudan bağlanamazsa oyun verisi bunun üzerinden gider. Kurulunca adresi `js/room.js` içindeki `RELAY_URL` satırına yazılır; boşsa oyun yalnızca doğrudan bağlantıyı dener.
- `models/tokyo.glb` — Tokyo sokak modelleri (neon tabelalar, torii kapısı, yatai tezgahı, pagoda, kule). `tools/tokyo_models.py` Blender betiğiyle üretilir: `blender -b --factory-startup -P tools/tokyo_models.py`. Dosya yüklenemezse oyun modelsiz de açılır.
- `audio/motor.wav` — motor sesi. Gerçek bir 6,5 beygirlik go-kart kaydından kesilmiş tek tek motor patlamaları; oyun bunları devire göre sıklaştırarak çalar. Kaynak: Freesound'da Hanbaal'ın "Go kart start" ve "fill kart and go" kayıtları (CC0, kamu malı).
- `2d/` — ilk yapılan, kuşbakışı 2D sürüm (`/2d/` adresinden açılır)
