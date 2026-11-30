import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import Storage from '../../modules/storage';
import { db, getSetting, setSetting } from '../db/db';
import { listOffline, scanUsb } from '../llm/modelStore';
import { GLYPHS } from './glyphAssets';
import LAYERS from './layers.json';

/**
 * Tamamen çevrimdışı harita: Türkiye PMTiles dosyası uygulama klasörüne kopyalanır, yazı tipleri
 * uygulamaya gömülüdür (ilk açılışta belgelere çıkarılır), stil burada üretilir. Hiçbir ağ isteği yok.
 * Stil: Protomaps basemaps "dark", Türkçe etiketler (layers.json, @protomaps/basemaps ile üretildi).
 */

const toPath = (uri: string) => decodeURIComponent(uri.replace(/^file:\/\//, '')).replace(/\/$/, '');
export const mapsDir = toPath(Paths.document.uri) + '/maps';
const glyphDir = toPath(Paths.document.uri) + '/glyphs';

let glyphsReady: Promise<void> | null = null;
/** Gömülü yazı tiplerini "glyphs/<Font Adı>/<aralık>.pbf" olarak bir kez çıkarır. */
export function ensureGlyphs() {
  if (!glyphsReady) {
    glyphsReady = (async () => {
      for (const [font, file, mod] of GLYPHS) {
        const dir = new Directory(Paths.document, 'glyphs', font);
        if (!dir.exists) dir.create({ intermediates: true });
        const dest = new File(dir, file);
        if (dest.exists) continue;
        const a = Asset.fromModule(mod);
        await a.downloadAsync();
        if (a.localUri) new File(a.localUri).copy(dest);
      }
    })();
  }
  return glyphsReady;
}

export function getMapFile(): string | null {
  const name = getSetting('mapFile');
  if (!name) return null;
  try {
    return Storage.listDir(mapsDir).some((e) => e.name === name) ? `${mapsDir}/${name}` : null;
  } catch {
    return null;
  }
}

/** Flash'taki (ya da OFFLINE klasöründeki) maps/*.pmtiles dosyaları. */
export function findMapSources() {
  const s = scanUsb();
  if (s.kind !== 'found') return [];
  return listOffline(s.offlinePath, 'maps').filter((e) => e.name.toLowerCase().endsWith('.pmtiles'));
}

/** Harita dosyasını uygulama klasörüne kopyalar (MapLibre content:// okuyamaz). */
export async function importMap(src: string, name: string, onProgress: (f: number) => void) {
  const id = 'map' + Date.now();
  const sub = Storage.addListener('onCopyProgress', (e) => {
    if (e.id === id && e.total > 0) onProgress(e.copied / e.total);
  });
  try {
    await Storage.copyFile(id, src, `${mapsDir}/${name}`);
  } finally {
    sub.remove();
  }
  setSetting('mapFile', name);
}

/** Çevrimdışı stil: PMTiles kaynağı + yerel yazı tipleri. */
export function buildStyle(mapPath: string) {
  return {
    version: 8 as const,
    glyphs: `file://${glyphDir}/{fontstack}/{range}.pbf`,
    sources: {
      protomaps: {
        type: 'vector' as const,
        url: `pmtiles://file://${mapPath}`,
        attribution: '© OpenStreetMap katkıcıları, Protomaps',
      },
    },
    layers: LAYERS as unknown[],
  };
}

// ── Kayıtlı noktalar ──
db.execSync(`CREATE TABLE IF NOT EXISTS places (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL,
  lat REAL NOT NULL, lon REAL NOT NULL, created_at INTEGER NOT NULL)`);

export type PlaceKind = 'toplanma' | 'ev' | 'su' | 'diger';
export type Place = { id: number; name: string; kind: PlaceKind; lat: number; lon: number };

export const listPlaces = () => db.getAllSync<Place>('SELECT id, name, kind, lat, lon FROM places ORDER BY id DESC');
export const addPlace = (name: string, kind: PlaceKind, lat: number, lon: number) =>
  db.runSync('INSERT INTO places (name, kind, lat, lon, created_at) VALUES (?, ?, ?, ?, ?)', name, kind, lat, lon, Date.now())
    .lastInsertRowId;
export const deletePlace = (id: number) => db.runSync('DELETE FROM places WHERE id = ?', id);

/** Büyük daire mesafesi (m) ve başlangıç yönü (derece, kuzeyden saat yönünde). */
export function distanceBearing(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000;
  const r = Math.PI / 180;
  const dLat = (lat2 - lat1) * r;
  const dLon = (lon2 - lon1) * r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLon / 2) ** 2;
  const dist = 2 * R * Math.asin(Math.sqrt(a));
  const y = Math.sin(dLon) * Math.cos(lat2 * r);
  const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos(dLon);
  return { dist, bearing: (Math.atan2(y, x) / r + 360) % 360 };
}

export const fmtDist = (m: number) =>
  m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',')} km`;
const DIRS = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
export const dirName = (deg: number) => DIRS[Math.round(deg / 45) % 8];
