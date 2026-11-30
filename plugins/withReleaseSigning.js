// Sürüm (release) APK'sını kendi anahtarımızla imzalar.
// Anahtar bilgisi repoya girmeyen proje kökündeki keystore.properties dosyasından okunur:
//   storeFile=siginak-release.keystore  storePassword=...  keyAlias=siginak  keyPassword=...
// Dosya yoksa Expo varsayılanı (debug anahtarı) kalır.
const { withAppBuildGradle } = require('expo/config-plugins');

const BLOCK = `
        release {
            def kp = new Properties()
            def kf = rootProject.file('../keystore.properties')
            if (kf.exists()) {
                kf.withInputStream { kp.load(it) }
                storeFile rootProject.file('../' + kp['storeFile'])
                storePassword kp['storePassword']
                keyAlias kp['keyAlias']
                keyPassword kp['keyPassword']
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    if (g.includes("keystore.properties")) return cfg;
    g = g.replace(/signingConfigs \{/, 'signingConfigs {' + BLOCK);
    // release yapı türündeki imzayı değiştir (debug bloğundakine dokunma)
    g = g.replace(/(release \{[^}]*?)signingConfig signingConfigs\.debug/, (m, pre) =>
      pre.includes('def kp') ? m : pre + "signingConfig rootProject.file('../keystore.properties').exists() ? signingConfigs.release : signingConfigs.debug",
    );
    cfg.modResults.contents = g;
    return cfg;
  });
};
