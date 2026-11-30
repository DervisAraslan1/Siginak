// Harita yazı tipleri (.pbf) uygulamaya gömülü varlık olarak paketlenir.
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('pbf');
module.exports = config;
