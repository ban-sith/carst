# Carst

Anime tarzı gece şehrinde, internet üzerinden oynanan 3D kart yarışı. Kurulum yok, sunucu yok: oda sahibinin tarayıcısı oyunu yürütür, diğerleri oda koduyla bağlanır.

## Nasıl oynanır

- **Sür:** Ok tuşları veya WASD. Telefonda ekrandaki düğmeler (gaz otomatik).
- **Fren:** Aşağı ok / S. Viraja girmeden frenle.
- **Kayma:** Virajda gazı kesersen ya da frene basarsan arka kayar. Gaza basınca kart toparlar.
- **Balçık:** Boşluk. Vurduğun kişi birkaç saniye yavaşlar.
- **Korna:** H.
- **Pervaneler:** Pistte dönen pervaneler var; kanada değen kart paramparça olur. Rakibine yandan ya da arkadan vurup onu pervaneye itebilirsin: vuran hızını korur, vurulan savrulur.
- **Kazalar:** Sert çarpınca parçalar kopar. Çok sert çarparsan kart komple dağılır, sürücü direksiyonla yerde kayar, sonra parçalar geri toplanır. Hasarlı kart yavaşlamaz, sadece komik görünür.

Pist yaklaşık 1,1 km, bir tur bir dakika kadar sürer: uzun düzlük sonunda firkete, hızlı S'ler, iki şikan, karusel ve yılan gibi kıvrılan iç bölüm. Menüden araç numaranı (0-99) ve plaka rengini seçebilirsin.

Sağ üstteki **Grafik** düğmesi zayıf bilgisayarlarda parlama efektlerini kapatır.

## Kardeşlerle oynamak için internete koymak (GitHub Pages)

1. github.com'da **New repository** ile `carst` adında, **Public** bir depo aç.
2. Depo sayfasında **Add file → Upload files** de. Bu klasördeki `index.html`, `style.css` dosyalarını, `js` ve `audio` klasörlerini sürükleyip bırak, **Commit changes** de. (İstersen eski 2D sürüm için `2d` klasörünü de ekle.)
3. **Settings → Pages** sayfasına git. "Branch" olarak `main` ve `/ (root)` seç, **Save** de.
4. Bir iki dakika sonra oyun şu adreste açılır: `https://KULLANICI-ADIN.github.io/carst/`

## Oyun kurmak

1. Adresi aç, ismini yaz, kartını seç, **Oda kur** de.
2. **Davet bağlantısını kopyala** ile bağlantıyı kardeşlerine gönder. Bağlantıyı açan kişinin oda kodu hazır gelir, **Katıl** demesi yeter.
3. Herkes **Hazırım** deyince tur sayısını seç ve **Yarışı başlat**.

Oda sahibi yarış boyunca oyun sekmesini açık ve önde tutmalı. Sekme arka plana alınırsa tarayıcı oyunu yavaşlatır ve herkes için takılır.

## Dosyalar

- `index.html`, `style.css`, `js/` — 3D oyun
- `audio/motor.wav` — motor sesi. Gerçek bir 6,5 beygirlik go-kart kaydından kesilmiş tek tek motor patlamaları; oyun bunları devire göre sıklaştırarak çalar. Kaynak: Freesound'da Hanbaal'ın "Go kart start" ve "fill kart and go" kayıtları (CC0, kamu malı).
- `2d/` — ilk yapılan, kuşbakışı 2D sürüm (`/2d/` adresinden açılır)
