# Sığınak

İnternet yokken de çalışan acil durum ve günlük kullanım asistanı (Android).

- **Sor:** telefonda çalışan yapay zekâ (Qwen3.5-4B). Fotoğraf da anlar. "Kaynaklı" modda cevabı çevrimdışı
  Vikipedi / WikiMed'den bulur ve [1], [2] gibi kaynak gösterir.
- **Ara:** çevrimdışı ansiklopediler (Kiwix ZIM dosyaları), makaleyi "Türkçe anlat" ile özetletme.
- **Harita:** çevrimdışı Türkiye haritası, GPS, toplanma alanı / ev / su kaynağı kaydetme, mesafe ve yön.
- **Acil:** AFAD, Türk Kızılay ve Sağlık Bakanlığı'nın resmi metinlerinden ilk yardım ve afet kartları (her kartta
  kaynak), fener, SOS ışığı (Mors).
- **Ayarlar:** 4 renk teması, model yönetimi, GPU/CPU seçimi, pil modu, depolama özeti.

Hiçbir özellik internet gerektirmez. Uygulama hiçbir veriyi dışarı göndermez.

## Gereksinimler

- Android 10 (API 29) veya üstü, 64 bit (arm64).
- En az 8 GB RAM önerilir (4B model ~3 GB tutar). Snapdragon/Adreno'lu telefonlarda GPU ile hızlıdır
  (S26 Ultra: ~17 token/sn); diğerlerinde CPU'da çalışır (Helio G96: ~2-3 token/sn).
- Boş alan: model ~3,2 GB, harita ~0,9 GB. ZIM dosyaları flash'tan doğrudan okunabilir.

## Kurulum

1. `Siginak-<sürüm>.apk` dosyasını telefona at ve aç ("Bilinmeyen kaynaklar" izni istenir).
2. Flash'ı (OTG) tak. Ayarlar → **Flash (OFFLINE)** → "Klasörü seç" ile flash'taki `OFFLINE` klasörünü seç.
   (Android 11+ USB belleği yalnızca bu seçimle açar; izin kalıcıdır.)
3. Ayarlar → modelin yanındaki **Kopyala**: model ve görüntü dosyası telefona kopyalanır, sonra flash'sız çalışır.
4. Ara sekmesi → **Flash'tan aç**: ansiklopediler eklenir.
5. Harita sekmesi → **Haritayı kopyala**.

## Flash düzeni

```
OFFLINE/
  models/   Qwen3.5-4B-Q4_0.gguf          (model)
            mmproj-Qwen3.5-4B-F16.gguf    (fotoğraf desteği; adı "mmproj" ile başlamalı)
  kiwix/    wikipedia_tr_all_maxi_*.zim   (Türkçe Vikipedi)
            wikipedia_en_medicine_*.zim   (WikiMed)
            ... diğer .zim dosyaları
  maps/     turkiye-*.pmtiles             (çevrimdışı harita)
```

Kaynaklar: modeller Hugging Face (`unsloth/Qwen3.5-4B-GGUF`), ZIM dosyaları `download.kiwix.org/zim/`.
Q4_0 seçilmesinin nedeni: Adreno GPU (OpenCL) yalnızca Q4_0 / Q6_K türlerini tam hızlandırıyor.

## Harita dosyasını üretmek (PMTiles)

Harita, Protomaps'in günlük OpenStreetMap derlemesinden Türkiye kesilerek üretilir. Tüm dünyayı indirmek gerekmez;
araç yalnızca gereken parçaları çeker.

1. `go-pmtiles` aracını indir: <https://github.com/protomaps/go-pmtiles/releases> (Windows için `pmtiles.exe`).
2. En son derlemenin tarihini bul: <https://maps.protomaps.com/builds/> (ör. `20261130`).
3. Kes (yaklaşık 900 MB, zoom 0-14 = sokak/bina düzeyi):

   ```
   pmtiles extract https://build.protomaps.com/20261130.pmtiles turkiye-20261130.pmtiles --bbox=25.5,35.7,45.0,42.3 --maxzoom=14
   pmtiles verify turkiye-20261130.pmtiles
   ```

4. Dosyayı flash'ta `OFFLINE/maps/` içine koy.

Daha küçük dosya için `--maxzoom=12` (sokak adları kaybolur) ya da yalnızca kendi ilin için daha dar bir
`--bbox` (batı,güney,doğu,kuzey) kullanılabilir. Harita stili (koyu, Türkçe etiketler) ve yazı tipleri uygulamanın
içindedir.

## Pil modu

Ayarlar → Pil: bağlam 2048 token, cevaplar en fazla ~400 token, kaynaklı cevapta daha az metin okunur, uygulama
2 dakikadan uzun arka planda kalırsa model bellekten çıkarılır (Sor ekranına dönünce kendiliğinden yüklenir).

## Kaynaktan derleme

```
npm install                    # Windows'ta PowerShell'den (llama.rn kurulum betiği tar kullanır)
npx expo prebuild --platform android
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

- Sürüm imzası: proje kökünde `keystore.properties` (storeFile, storePassword, keyAlias, keyPassword) ve anahtar
  dosyası varsa `plugins/withReleaseSigning.js` onunla imzalar; ikisi de repoya girmez. Anahtarı kaybedersen
  güncellemeler eski kurulumun üstüne yüklenemez — yedekle.
- Windows'ta uzun yol sorunu için Android SDK'ya CMake 3.31.6 kurulmalı; `plugins/withCmakeDir.js` onu seçer.
- 16 GB RAM'li bilgisayarda Gradle'a `--max-workers=2 -Pkotlin.compiler.execution.strategy=in-process` ekle.

## Yapı

```
src/app/         rotalar (expo-router)
src/screens/     ekranlar (Sor, Ara, Makale, Harita, Acil, Kart, Ayarlar)
src/llm/         model yükleme, sohbet, model dosyaları, fotoğraf
src/rag/         kaynaklı cevap (sorgu üretme → ZIM arama → paragraf seçme → atıflı cevap)
src/zim/         ZIM kitaplığı
src/maps/        çevrimdışı harita stili, yazı tipleri, kayıtlı noktalar
src/emergency/   acil durum kartları (kaynaklı)
src/db/          SQLite (ayarlar, sohbet, noktalar)
modules/zim/     Kotlin: libkiwix ile ZIM okuma, arama, makaleler için yerel sunucu (127.0.0.1)
modules/storage/ Kotlin: USB/SAF, büyük dosya kopyalama, fener, bellek bilgisi
```

## Uyarı

Acil durum kartları bilgilendirme amaçlıdır, ilk yardım eğitiminin yerini tutmaz. Yapay zekâ cevapları hatalı
olabilir; hayati durumlarda **112**'yi arayın.

Harita verisi © OpenStreetMap katkıcıları (ODbL), Protomaps. Ansiklopediler © Vikipedi katkıcıları (CC BY-SA),
Kiwix. Model: Qwen3.5 (Apache 2.0).
