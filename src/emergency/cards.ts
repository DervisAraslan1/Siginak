/**
 * Acil durum kartları — İNTERNETSİZ, uygulamaya gömülü.
 * İÇERİK UYDURULMADI: yalnızca aşağıdaki resmi kaynaklardan derlendi (30.11–01.12.2026'da erişildi).
 * Adımlar ve sayılar kaynağa sadık; ifade sadeleştirildi. Her kartta kaynağı yazar.
 * Resmi kaynak bulunamadığı için EKLENMEYENLER: düdük/ışık işaret kodları, soba-karbonmonoksit zehirlenmesi.
 */

export type Source = { name: string; url: string };
export type Section = { h?: string; items: string[]; warn?: boolean };
export type CatId = 'ilkyardim' | 'deprem' | 'su' | 'isinma' | 'iletisim';
export type Card = { id: string; cat: CatId; title: string; icon: string; first?: string; sections: Section[]; sources: Source[] };

export const CATEGORIES: { id: CatId; title: string; icon: string; tint: string }[] = [
  { id: 'ilkyardim', title: 'İlk yardım', icon: 'medkit', tint: '#FF5A5F' },
  { id: 'deprem', title: 'Deprem', icon: 'home', tint: '#FFB547' },
  { id: 'su', title: 'Su ve gıda', icon: 'water', tint: '#4FB3FF' },
  { id: 'isinma', title: 'Isınma ve sıcak', icon: 'thermometer', tint: '#B69CFF' },
  { id: 'iletisim', title: 'İletişim', icon: 'call', tint: '#5BE49B' },
];

const SB: Source = { name: 'T.C. Sağlık Bakanlığı ASHGM — İlk Yardım Uygulamaları Beceri Rehberi (2024)', url: 'https://dosyaism.saglik.gov.tr/Eklenti/233113/0/ilk-yardim-uygulamalari-beceri-rehberi-2024pdf.pdf' };
const KZ: Source = { name: 'Türk Kızılay — İlk Yardım Cep Kitabı', url: 'https://www.kizilay.org.tr/Upload/Dokuman/Dosya/ilk-yardim-cep-kitabi--28-11-2018-74712434.pdf' };
const AF1: Source = { name: 'AFAD — Deprem Anında Neler Yapmalısınız?', url: 'https://www.afad.gov.tr/deprem-aninda-neler-yapmalisiniz' };
const AF2: Source = { name: 'AFAD — Deprem Öncesi, Anı ve Sonrası Alabileceğiniz Önlemler', url: 'https://www.afad.gov.tr/deprem-oncesi-ani-ve-sonrasi-alabileceginiz-onlemleri-biliyor-musunuz' };
const AF3: Source = { name: 'AFAD — Afet ve Acil Durum Çantası Nasıl Hazırlanmalı?', url: 'https://www.afad.gov.tr/afet-ve-acil-durum-cantasi-nasil-hazirlanmali' };
const AF4: Source = { name: 'AFAD — Buzlanma ve Don', url: 'https://www.afad.gov.tr/buzlanma-ve-don' };
const SU1: Source = { name: 'Sağlık Bakanlığı Deprem Platformu — Afetlerde Bireysel Su Temini ve Kişisel Hijyen', url: 'https://deprem.saglik.gov.tr/halk-sagligina-yonelik-bilgiler/guvenli-su/afetlerde-bireysel-su-temini-ve-kisisel-hijyen.html' };
const SU2: Source = { name: 'Sağlık Bakanlığı Deprem Platformu — Su Dezenfeksiyonu İçin Sodyum Hipoklorit Kullanımı', url: 'https://deprem.saglik.gov.tr/halk-sagligina-yonelik-bilgiler/guvenli-su/su-dezenfeksiyonu-icin-sodyum-hipoklorit-camasir-suyu-kullanimi.html' };
const GD: Source = { name: 'Sağlık Bakanlığı Deprem Platformu — Su ve Besinler ile Bulaşan Hastalıkların Önlenmesi', url: 'https://deprem.saglik.gov.tr/halk-sagligina-yonelik-bilgiler/beslenme-ve-gida-hijyeni/su-ve-besinler-ile-bulasan-hastaliklari-onlenmesi.html' };

export const CARDS: Card[] = [
  { id: 'bilinc', cat: 'ilkyardim', title: 'Bilinç kaybı', icon: 'body', first: 'Önce kendi güvenliğini sağla. Omuzlarına dokun, yüksek sesle “İyi misiniz?” diye sor.', sources: [SB], sections: [
    { h: 'Yanıt yoksa', items: ['Etrafına seslen. Biri gelirse 112’yi aramasını ve varsa OED (şok cihazı) getirmesini söyle; kimse yoksa 112’yi kendin ara.', 'Telefonun hoparlörünü aç, 112 görevlisinin söylediklerini uygula.', 'Ağzına bak: görünen katı bir cisim varsa ve eminsen tek hamlede çıkar; emin değilsen dokunma, arkaya itme.', 'Baş geri–çene yukarı: bir elle alnı hafifçe geriye it, diğer elin iki parmağıyla çeneyi kaldır.', 'Nefes alıyor mu, göğsü kalkıp iniyor mu kontrol et.'] },
    { h: 'Nefes alıyorsa: derlenme (yan yatış) pozisyonu', items: ['Yanına diz çök; iki bacağı da uzanmış olsun.', 'Yakın kolunu vücuduna dik açıyla, avuç içi yukarı bakacak şekilde yukarı bük.', 'Diğer kolunu göğsünden getir, el arkasını sana yakın yanağına koy ve tut.', 'Uzaktaki bacağı dizinden tut, ayağı yerde kalacak şekilde büküp kendine doğru çevir.', 'Üst bacağın kalça ve dizi dik açı yapsın; başı hafifçe geriye eğ, ağız yere doğru eğimli olsun.', 'Yalnız bırakma, nefesini izle. Nefes durursa kalp masajına başla.'] },
    { h: 'Nefes almıyorsa', warn: true, items: ['Hemen “Kalp masajı (CPR)” kartına geç.'] },
  ] },
  { id: 'cpr', cat: 'ilkyardim', title: 'Kalp masajı (CPR) — yetişkin', icon: 'heart', first: 'Yanıt yok ve nefes almıyorsa: 112’yi aratıp hemen göğüs basısına başla.', sources: [SB], sections: [
    { h: 'El yeri', items: ['Sert zemine sırt üstü yatır.', 'Bir elinin topuğunu göğüs kemiğinin (iman tahtası) alt yarısına koy; en alttaki çıkıntıdan uzak dur.', 'Diğer elini üstüne koy, parmaklarını kilitle; avuç içi ve parmaklar göğse değmesin.', 'Kolların dirseklerden bükülmesin.'] },
    { h: 'Bası', items: ['Göğsü en az 5 cm, en fazla 6 cm çöktür.', 'Dakikada 100–120 bası hızında bas.', 'Her basıdan sonra göğsün geri gelmesine izin ver; ellerini kaldırma.', 'Ara verme; zorunlu kesinti 10 saniyeyi geçmesin.'] },
    { h: 'Soluk verebiliyorsan', items: ['30 bası, 2 soluk şeklinde devam et.', 'Baş geri–çene yukarıda burnu kapat, ağzına ağzını yerleştirip göğüs kalkana kadar 1 saniyede üfle.', 'Soluk veremiyorsan yalnızca göğüs basısına devam et.'] },
    { h: 'Şok cihazı (OED) gelirse', items: ['Cihazı aç, sesli komutları izle; pedleri çıplak göğse şemadaki gibi yapıştır.', 'Analiz ve şok sırasında kimse kişiye dokunmasın.', 'Şoktan sonra hemen basıya devam et; cihazı kapatma, pedleri çıkarma.'] },
    { h: 'Canlanırsa', items: ['Hareket, öksürük, normal nefes görürsen derlenme pozisyonu ver ve izle.'] },
  ] },
  { id: 'bogulma', cat: 'ilkyardim', title: 'Boğulma (yetişkin)', icon: 'alert-circle', first: '“Boğuluyor musun?” diye sor. Güçlü öksürüyorsa öksürmeye devam etmesini söyle.', sources: [SB], sections: [
    { h: 'Öksürük zayıflıyorsa: 5 sırt vuruşu', items: ['Yanında ve biraz arkasında dur, bir elinle göğsünü destekleyip öne eğ.', 'Diğer elinin topuğuyla kürek kemiklerinin arasına ileri doğru 5 kez sert vur.'] },
    { h: 'Konuşamıyor, nefes alamıyorsa: 5 karın basısı', items: ['Yardım iste, 112’yi aratın.', 'Arkasına geç, kollarını karnının üstüne sar, öne eğ.', 'Bir elini yumruk yap; başparmak tarafını göbek ile göğüs kemiğinin ucu arasına koy.', 'Diğer elinle kavra, içeri ve yukarı keskin şekilde çek; 5 kez.', 'Çıkmazsa 5 sırt vuruşu ve 5 karın basısını sırayla sürdür.', 'Hamile (20. hafta ve sonrası) ya da karnı kavranamayan kişide göğüs kemiğinin alt yarısına bas.'] },
    { h: 'Bilinci kaybolursa', warn: true, items: ['Dikkatle yere yatır, 112 arandığından emin ol, kalp masajına başla.'] },
    { items: ['Cisim çıksa bile mutlaka sağlık kuruluşuna gidilmeli.'] },
  ] },
  { id: 'kanama', cat: 'ilkyardim', title: 'Kanama', icon: 'water', first: 'Temiz bir bezle yaraya doğrudan ve kesintisiz bastır. 112’yi ara.', sources: [SB], sections: [
    { h: 'Doğrudan bası', items: ['Sırt üstü yatır (hafif yarada oturtabilirsin); yaralı bölgedeki yüzük, saat, bilezikleri çıkar.', 'Gazlı bez, mendil, havlu ya da temiz kumaşla küçük yarada parmakla, büyük yarada avuçla bastır.', 'Basıyı en az 5 dakika sabit ve kesintisiz sürdür.', 'Bez ıslanırsa kaldırma; üstüne yenisini koyup bastırmaya devam et.', 'Kanama 10 dakikada durmazsa bez ekle, daha geniş alana daha sıkı bastır.', 'Bezi basınçlı bandajla sabitle; dolaşımı kesecek kadar sıkma (artan ağrı, uyuşma, renk değişimi = çok sıkı).'] },
    { h: 'Turnike — yalnızca durdurulamayan, hayatı tehdit eden kol/bacak kanamasında', warn: true, items: ['Kol ya da uyluğa, kanamaya en yakın sağlam deriye uygula.', 'Kanama durana kadar sık, durunca daha fazla sıkma.', 'Üstünü örtme; uyguladığın saati üzerine yaz.', 'Birden çok yaralı varsa alnına “T” yaz. Ekip gelene kadar gevşetme, açma.'] },
  ] },
  { id: 'sok', cat: 'ilkyardim', title: 'Şok', icon: 'pulse', first: '112’yi ara. Düz zemine sırt üstü yatır, mümkün olduğunca hareket ettirme.', sources: [SB], sections: [
    { items: ['Bilinç, hava yolu, solunum ve dolaşımı kontrol et; dış kanamayı durdur.', 'Şok pozisyonu ver; sıkı giysileri gevşet, ıslak giysileri fazla oynatmadan çıkar ya da kes.', 'Ağzından kan gelen ya da kusan kişiyi düz şekilde yan çevir.', 'Üstünü ört ama aşırı ısıtma. Yiyecek ve içecek verme.', 'Bilincini ve yaşam bulgularını 2–3 dakikada bir kontrol et; ekip gelene kadar yanından ayrılma.'] },
  ] },
  { id: 'yanik', cat: 'ilkyardim', title: 'Yanık', icon: 'flame', first: 'Hâlâ yanıyorsa koşmasını engelle, üstünü battaniyeyle örtüp yuvarla.', sources: [KZ], sections: [
    { h: 'Isı ile yanık', items: ['Yaşam bulgularını değerlendir.', 'Yanık bölgeyi en az 20 dakika soğuk su altında tut.', 'Şişme olacağından takıları ve giysileri çıkar.', 'Su toplayan yerleri patlatma, yanığa hiçbir şey sürme, bandaj yapma; temiz bezle ört.', 'Kişiyi battaniyeyle ört, 112’yi ara.', 'Yanık geniş, sağlık kurumu uzak, kusma yok ve bilinç açıksa: 1 litre su + 1 çay kaşığı karbonat + 1 çay kaşığı tuz içir.'] },
    { h: 'Kimyasal yanık', items: ['Kimyasalın temasını hemen kes, giysileri çıkar.', 'Bol, tazyiksiz suyla en az 20–25 dakika yumuşakça yıka; ört, tıbbi yardım iste.'] },
    { h: 'Elektrik yanığı', warn: true, items: ['Dokunmadan önce elektriği kes; kesemiyorsan yalıtkan bir cisimle ayır.', 'Yaşam bulgularını değerlendir, kımıldatma, yanığı ört, tıbbi yardım iste.'] },
  ] },
  { id: 'kirik', cat: 'ilkyardim', title: 'Kırık, çıkık, burkulma', icon: 'bandage', first: 'Hayatı tehdit eden başka yaralanma varsa önce ona bak. Kişiyi hareket ettirme.', sources: [KZ], sections: [
    { h: 'Kırık belirtileri', items: ['Hareketle artan şiddetli ağrı, şekil bozukluğu, şişlik, morarma, hareket kısıtlılığı, işlev kaybı.'] },
    { h: 'Kırıkta', items: ['Yerine oturtmaya çalışma, ani hareketlerden kaçın; koldaysa yüzük, saati çıkar.', 'Açık kırıkta önce yarayı temiz bezle ört.', 'Bir üst ve bir alt eklemi de içine alacak şekilde karton, tahta gibi sert cisimle sabitle.', 'Yukarıda tutarak dinlendir; nabzı ve deri rengini kontrol et.', 'Sıcak tut, tıbbi yardım iste.'] },
    { h: 'Çıkıkta', items: ['Eklemi bulunduğu şekilde sabitle; asla yerine oturtma.', 'Ağızdan bir şey verme; nabız, deri rengi ve ısıyı kontrol et; tıbbi yardım iste.'] },
    { h: 'Burkulmada', items: ['Dolaşımı engellemeyecek sıkıştırıcı bandajla sabitle.', 'Yukarı kaldır, soğuk uygula, hareket ettirme; geçmezse tıbbi yardım iste.'] },
  ] },
  { id: 'deprem-ani', cat: 'deprem', title: 'Deprem anında', icon: 'warning', first: 'ÇÖK – KAPAN – TUTUN. Panik yapma, dışarı koşma.', sources: [AF1, AF2], sections: [
    { h: 'Bina içindeysen', items: ['Sabitlenmemiş dolap, raf ve pencerelerden uzak dur.', 'Sağlam masa altına ya da dolgun koltuk, kanepe, içi dolu sandık yanına çömel; başını kollarınla, yastık ya da kitapla koru.', 'Diz üstü çök, başını ve enseni koruyarak kapan, sabit bir yere tutun; sarsıntı geçene kadar bekle.', 'Yataktaysan kal, başını yastıkla koru (üstüne ağır eşya düşebilecekse en yakın güvenli yere geç).', 'Merdivene, çıkışa koşma; asansör kullanma; balkona çıkma, pencereden atlama.', 'Telefonu yalnızca acil durum ve yangın için kullan. Kibrit, çakmak yakma; elektrik düğmesine dokunma.', 'Tekerlekli sandalyedeysen tekerlekleri kilitle, baş ve boynunu koru.'] },
    { h: 'Açık alandaysan', items: ['Elektrik hatları, binalar, direkler, ağaçlar ve duvar diplerinden uzaklaş; açıkta çömel.', 'Deniz kıyısından ve kaya düşebilecek yamaç altlarından uzaklaş.'] },
    { h: 'Araçtaysan', items: ['Güvenliyse yolu kapatmadan sağa yanaş; bina, ağaç, direk, üst geçit altında durma.', 'Hasarlı yol, köprü ve rampaları kullanma.', 'Tünelde ve çıkışa uzaksan aracı durdur, inip yanına yan yat, ellerini başının üstünde birleştir.'] },
    { h: 'Metro ya da trendeysen', items: ['Gerekmedikçe inme; sıkıca tutun, personelin talimatlarını izle.'] },
  ] },
  { id: 'deprem-sonra', cat: 'deprem', title: 'Deprem sonrası', icon: 'exit', first: 'Önce kendi güvenliğinden emin ol. Gaz kokusu varsa vanayı kapat, camları aç, binayı terk et.', sources: [AF2, AF1], sections: [
    { items: ['Elektrik, gaz ve su vanalarını kapat; soba ve ısıtıcıları söndür.', 'Acil durum çantanı al, belirlediğin yoldan çık, toplanma alanına git.', 'Artçılar olur; sarsıntılar bitene kadar hasarlı binalara girme.', 'Hasarlı binalardan ve enerji hatlarından uzak dur.', 'Önce yakınında yardıma ihtiyacı olanlara yardım et; yaşlı, bebek, hamile ve engellilere öncelik ver.', 'Radyo ve televizyondan resmi uyarıları dinle; sokakları acil araçlar için boş bırak.'] },
  ] },
  { id: 'enkaz', cat: 'deprem', title: 'Enkaz altındaysan', icon: 'hand-left', first: 'Panik yapma. Kibrit ve çakmak yakma.', sources: [AF1, AF2], sections: [
    { items: ['Hareket etme, toz kaldırma; ağzını ve burnunu mendil ya da giysinle kapat.', 'Hayatını riske atacak çıkış hareketlerine kalkışma; ekipler sana ulaşmaya çalışacak.', 'Enerjini idareli kullan.', 'Borulara, kalorifere, duvara ya da zemine vurarak yerini bildir; ıslık çal.', 'Bağırmayı son çareye bırak: tehlikeli miktarda toz yutabilirsin.', 'Ekiplerin seslerini dinle ve onlara seslen.'] },
  ] },
  { id: 'deprem-once', cat: 'deprem', title: 'Deprem öncesi hazırlık', icon: 'construct', sources: [AF2], sections: [
    { h: 'Evde', items: ['Dolapları ve devrilebilecek eşyaları birbirine ve duvara sabitle.', 'Soba ve ısıtıcıları duvara ya da yere sabitle.', 'Avize, klima gibi cihazları sağlam kancayla, pencereden uzak as.', 'Yatağı pencere ve devrilebilecek dolap yanına koyma; üstünde ağır eşyalı raf olmasın.', 'Zehirli, yanıcı maddeleri sabitle ve etiketle; çıkış yollarını boşalt.'] },
    { h: 'Aile planı', items: ['Afete hazırlık planı yap; 6 ayda bir gözden geçir, tatbikat yap.', 'İletişim yolu, alternatif buluşma yerleri ve bölge dışında bir bağlantı kişisi belirle.', 'Önemli belgelerin kopyalarını su geçirmez şekilde sakla; bir kopyasını bölge dışı kişiye ver.', 'Deprem sigortası yaptır; yangın söndürücüyü erişilebilir tut, yılda bir bakım yaptır.'] },
  ] },
  { id: 'canta', cat: 'deprem', title: 'Afet ve acil durum çantası', icon: 'bag-handle', first: 'Deprem sonrası ilk 72 saat için hazırla; kolay ulaşılır yerde tut.', sources: [AF3], sections: [
    { h: 'Gıda ve su', items: ['Yüksek kalorili, dayanıklı gıdalar (konserve, kuru meyve, tahin–pekmez, meyve suyu).', 'Her aile üyesine yetecek içme suyu.'] },
    { h: 'Belge kopyaları', items: ['Kimlik (nüfus cüzdanı, ehliyet)', 'Tapu, sigorta, ruhsat; Zorunlu Deprem Poliçesi', 'Diploma, pasaport, banka cüzdanı; evcil hayvan sağlık karnesi'] },
    { h: 'Giyecek', items: ['İç çamaşırı, çorap, yağmurluk, iklime uygun giysiler'] },
    { h: 'Hijyen', items: ['Sabun ve dezenfektan, diş fırçası ve macunu, ıslak mendil, tuvalet kâğıdı, hijyenik ped'] },
    { h: 'Diğer', items: ['İlk yardım çantası', 'Uyku tulumu ya da battaniye', 'Çakı, düdük, küçük makas', 'Kâğıt, kalem', 'Pilli radyo, el feneri ve uzun ömürlü yedek piller'] },
    { items: ['Bebek, yaşlı, engelli ve evcil hayvanların özel ihtiyaçlarını da ekle.'] },
  ] },
  { id: 'su', cat: 'su', title: 'Güvenli içme suyu', icon: 'water', first: 'Önce ambalajlı su. Yakıt ya da kimyasal bulaşmış suyu asla kullanma.', sources: [SU1, SU2, GD], sections: [
    { h: 'Kaynatma', items: ['Bulanık suyu temiz tülbentten süz, durulana kadar beklet.', 'Tamamen kaynat ve en az 1 dakika kaynamaya devam ettir; soğutup kullan.'] },
    { h: 'Kaynatamıyorsan: çamaşır suyuyla', warn: true, items: ['Yalnızca parfümsüz, katkısız, sodyum hipoklorit içeren çamaşır suyu kullan.', 'Önce %1’lik çözelti: %5’lik ürün 1 bardak + 4 bardak su; %6’lık 1+5; %9’luk 1+8; %10’luk 1+9.', '19 litrelik damacanaya bu çözeltiden 3 çay kaşığı ekle, 30 dakika bekle, sonra kullan.', '%1’lik çözeltiyi KESİNLİKLE içme.'] },
    { items: ['Şebeke suyunu yetkililerin uyarılarına göre kullan; kesinti sonrası yüksek dozda klorlanabilir.'] },
  ] },
  { id: 'gida', cat: 'su', title: 'Gıda ve hijyen', icon: 'restaurant', first: 'Kaynat, pişir, soy ya da at.', sources: [GD], sections: [
    { items: ['Soğukta saklanmamış et ve süt ürünlerinden kaçın.', 'İyi pişir, sıcak ye, üzerini kapat; kendin soymadığın çiğ yiyeceklerden kaçın.', 'Sebze ve meyveyi 1 litre suya 20–30 damla %1’lik klor çözeltisi katılmış suda 15 dakika beklet.', 'Ellerini yemek öncesi, tuvalet, bebek bezi ve yara bakımı sonrası sabun ve güvenli suyla yıka.', 'Tuvaleti su kaynağından uzağa kur; çamaşırı içme suyu kaynağından 50 metre uzakta yıka.', 'Sel sularından ve kirli birikintilerden uzak dur.'] },
  ] },
  { id: 'soguk', cat: 'isinma', title: 'Soğuk ve don', icon: 'snow', sources: [AF4, KZ], sections: [
    { h: 'Korunma', items: ['Vücudu sıcak tutan giysiler giy; açık alanda uzun kalma.', 'Hava −10 °C ve altındaysa zorunlu değilsen dışarı çıkma.', 'Kayma tehlikesine, sarkan elektrik tellerine ve buz sarkıtlarına dikkat et.', 'Kesintilere karşı fener ve fazladan içme suyu bulundur.', 'İlaca ya da cihaza bağlı tedavin varsa önceden kontrol et.'] },
    { h: 'Donmada ilk yardım', warn: true, items: ['Ilık ortama al, soğukla temasını kes, sakinleştir; hareket ettirme.', 'Kuru giysi giydir; bilinci açıksa sıcak, şekerli içecek ver.', 'Donuk bölgeyi ASLA ovma; kendiliğinden ısınsın. Su toplamış yerleri patlatma, ört.', 'El ve ayakları doğal pozisyonda tut; tıbbi yardım iste.'] },
  ] },
  { id: 'sicak', cat: 'isinma', title: 'Sıcak çarpması', icon: 'sunny', first: 'Kişiyi serin ve havadar bir yere al.', sources: [KZ], sections: [
    { items: ['Giysilerini çıkar.', 'Sırt üstü yatır, kol ve bacaklarını yükselt.', 'Bulantı yoksa ve bilinci açıksa su, tuz ve karbonatla hazırlanmış sıvı ya da soda içir.', 'Tıbbi yardım iste (112).'] },
  ] },
  { id: 'iletisim', cat: 'iletisim', title: 'Acil iletişim', icon: 'call', first: 'Tüm acil durumlar için: 112', sources: [AF2, AF1, SB], sections: [
    { h: '112’yi ararken', items: ['Telefonun hoparlörünü aç, görevlinin söylediklerini uygula.', 'Yanında başkası varsa biri ilk yardımı yaparken diğeri arasın.'] },
    { h: 'Afet sonrası', items: ['Telefonu yalnızca acil durum ve yangın için kullan; hatları meşgul etme.', 'Radyo ve televizyondan resmi uyarıları dinle (çantada pilli radyo).', 'Aile buluşma noktasına ve toplanma alanına git.', 'Bölge dışındaki bağlantı kişisi üzerinden ailene haber ver.'] },
    { h: 'Enkaz altında yerini bildirme', items: ['Borulara, duvara, zemine vur; ıslık ya da düdük çal. Bağırmayı son çareye bırak.'] },
  ] },
];

export const cardById = (id: string) => CARDS.find((c) => c.id === id);
