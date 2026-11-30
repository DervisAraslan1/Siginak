// Windows'ta SDK'daki eski ninja (CMake 3.22) 260 karakterden uzun yolları kaldıramıyor.
// Bu eklenti prebuild sonrası android/local.properties dosyasına daha yeni CMake'in yolunu yazar.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = function withCmakeDir(config, { version = '3.31.6' } = {}) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
      if (process.platform !== 'win32' || !sdk) return cfg;
      const dir = path.join(sdk, 'cmake', version);
      if (!fs.existsSync(dir)) return cfg;
      const file = path.join(cfg.modRequest.platformProjectRoot, 'local.properties');
      let txt = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      txt = txt.split(/\r?\n/).filter((l) => l && !l.startsWith('cmake.dir=')).join('\n');
      const val = dir.split(path.sep).join('/').replace(':', String.fromCharCode(92) + ':');
      fs.writeFileSync(file, (txt ? txt + '\n' : '') + 'cmake.dir=' + val + '\n');
      return cfg;
    },
  ]);
};
