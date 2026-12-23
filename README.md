# Carst

İnternet üzerinden oynanan 3D karting. İki pist var: Tokyo Gecesi ve İstanbul Park. Kurulum yok, sunucu yok: oda sahibinin tarayıcısı oyunu yürütür, diğerleri oda koduyla bağlanır.

## Nasıl oynanır

Tuşlar yarış başlarken ekranın altında yazar, birkaç saniye sonra kaybolur.

- **Sür:** Ok tuşları veya WASD. Telefonda ekrandaki düğmeler (gaz otomatik).
- **Drift ve turbo:** Dönerken frene dokun, arka atılır. Yanlamayı uzun tutup direksiyonu bırakınca turbo gelir (mavi kıvılcım: turbo, pembe kıvılcım: süper turbo).
- **Balçık:** Boşluk. Dolması 9 saniye sürer. Vurduğun kişi kısa süre yavaşlar ve önünü zor görür.
- **Korna:** H. **Arkaya bak:** B. **Yola dön:** R.
- **Rüzgar gölgesi:** Birinin tam arkasında gidince hızlanırsın.
- **Roket kalkış:** Yeşilden hemen önce gaza basan roket gibi kalkar, erkenden basılı tutan patinaj yapar.

## Kazalar

- Her darbe kartı değdiği yerden ezer, çarpanın boyası üstünde kalır. Hasarlı kart hız kaybetmez.
- Sert kazada kart akordeon, muz, pide, burgu, balon ya da kıyma olur; parçaları saçılır, sürücü fırlar. İki üç saniyede geri toplanır, gaza art arda basmak bunu hızlandırır.
- Kopan parçalar yolda kalır, üstünden geçen onları savurur. Bazı parçalar yarış sonuna kadar geri gelmez.
- Tokyo pistinde dönen pervaneler ve iki hemzemin geçitten geçen bir tren var. Rakibini onlara itersen kaza senin hanene yazılır.
- Otomatlar, koliler, çöp kutuları ve tabelalar da çarpınca uçar.

## Pistler

Pisti odada, oda sahibi seçer.

- **Tokyo Gecesi:** 1,4 km, bir tur bir dakika kadar. Meydan, dar neon sokak, zıplama, tren geçitleri, sakura parkı, üst geçit, tünel.
- **İstanbul Park:** Gerçek pistin birebir çizgisi, 5,34 km ve 14 viraj. Yükseklikler gerçek: en alçak ve en yüksek nokta arasında 41 metre var, yokuşlar yüzde 8'i geçiyor. Kart burada daha hızlı (düzlükte 160 km/sa) ve vitesli gibi ses çıkarır. Bir tur iki buçuk dakika kadar sürer. Yokuş yukarı yavaşlar, yokuş aşağı hızlanırsın; çim ve çakıl yavaşlatır. Pervane ve tren yok.

Yarış sonunda podyum ve ödüller var.

**Grafik** düğmesi otomatikte durursa oyun takıldığını fark edince görüntüyü kendiliğinden sadeleştirir. Oyun kasıyorsa **F3**'e bas: kare hızı, çözünürlük ve kullanılan ekran kartı yazar. Tarayıcı ekran kartını kullanmıyorsa Chrome'da Ayarlar > Sistem > "Kullanılabilir olduğunda grafik hızlandırmayı kullan" seçeneğini açıp Chrome'u yeniden başlat.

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
- `models/kart.glb`, `models/sehir.glb` — kart ve şehir modelleri. Blender betiğiyle üretilir: `blender -b --factory-startup -P tools/carst_modelleri.py`.
- `js/istanbul_veri.js` — İstanbul Park'ın çizgisi, yükseklikleri, tribün ve bina yerleri. `node tools/istanbul_veri.mjs` ile üretilir. Çizgi ve binalar: © OpenStreetMap katkıcıları (ODbL). Yükseklikler: AWS Terrain Tiles (SRTM, EU-DEM).
- `models/istanbul.glb` — tribün, pit binası, ağaç gibi modeller: `blender -b --factory-startup -P tools/istanbul_modelleri.py`.
- `audio/motor.wav` — motor sesi. Gerçek bir 6,5 beygirlik go-kart kaydından kesilmiş tek tek motor patlamaları; oyun bunları devire göre sıklaştırarak çalar. Kaynak: Freesound'da Hanbaal'ın "Go kart start" ve "fill kart and go" kayıtları (CC0, kamu malı).
- `2d/` — ilk yapılan, kuşbakışı 2D sürüm (`/2d/` adresinden açılır)
- `alp/` — bir önceki sürümün yedeği (oyunun çalışması için gerekmez)
