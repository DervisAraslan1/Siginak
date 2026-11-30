import { Paths } from 'expo-file-system';
import Storage, { type DirEntry, type Volume } from '../../modules/storage';
import { getSetting, setSetting } from '../db/db';
import { getOfflineTree, listOfflineSub, offlineReachable } from '../storage/offline';

export const DEFAULT_MODEL = 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf';

function uriToPath(uri: string) {
  return decodeURIComponent(uri.replace(/^file:\/\//, '')).replace(/\/$/, '');
}

/** Modellerin kopyalandığı dahili klasör (uygulama silinince gider). */
export const modelsDir = uriToPath(Paths.document.uri) + '/models';

export function listInstalledModels(): DirEntry[] {
  try {
    return Storage.listDir(modelsDir).filter((e) => !e.isDir && e.name.toLowerCase().endsWith('.gguf'));
  } catch {
    return [];
  }
}

export function getActiveModel(): string | null {
  const name = getSetting('activeModel');
  if (name && listInstalledModels().some((m) => m.name === name)) return name;
  const all = listInstalledModels();
  const def = all.find((m) => m.name === DEFAULT_MODEL) ?? all[0];
  return def ? def.name : null;
}

export function setActiveModel(name: string) {
  setSetting('activeModel', name);
}

export function modelPath(name: string) {
  return `${modelsDir}/${name}`;
}

export type UsbScan =
  | { kind: 'needPermission' }
  /** OFFLINE klasörü henüz seçilmedi (SAF) */
  | { kind: 'needFolder'; usbPresent: boolean }
  | { kind: 'noUsb'; volumes: Volume[] }
  | { kind: 'noOffline'; volumes: Volume[] }
  /** offlinePath: SAF ağaç URI'si (content://) ya da dosya yolu */
  | { kind: 'found'; offlinePath: string; label: string };

/**
 * Birimler, USB önce. Android 17'de USB biriminin yolu /mnt/media_rw/<uuid> olarak dönüyor ve uygulama
 * orayı okuyamıyor; erişilebilir yol /storage/<uuid>. OFFLINE klasörü bu yolda yeniden aranır.
 */
export function listVolumesFixed(): Volume[] {
  return Storage.listVolumes()
    .map((v) => {
      if (v.offlinePath || !v.uuid) return v;
      const path = `/storage/${v.uuid}`;
      try {
        const off = Storage.listDir(path).find((e) => e.isDir && e.name.toUpperCase() === 'OFFLINE');
        return { ...v, path, offlinePath: off ? off.path : '' };
      } catch {
        return { ...v, path };
      }
    })
    .sort((a, b) => Number(b.removable) - Number(a.removable));
}

/**
 * OFFLINE klasörünü bulur. Öncelik: kullanıcının SAF ile seçtiği flash klasörü (USB OTG için tek
 * çalışan yol). Seçilmemişse dosya yolundan (dahili hafıza / SD kart) arar.
 */
export function scanUsb(): UsbScan {
  const volumes = Storage.listVolumes();
  const usbPresent = volumes.some((v) => v.removable && v.state === 'mounted');
  const tree = getOfflineTree();
  if (tree) {
    if (offlineReachable()) return { kind: 'found', offlinePath: tree, label: 'Flash (OFFLINE)' };
    return { kind: 'noUsb', volumes };
  }
  if (Storage.hasAllFilesAccess()) {
    const hit = listVolumesFixed().find((v) => v.offlinePath);
    if (hit && !(hit.primary && usbPresent)) return { kind: 'found', offlinePath: hit.offlinePath, label: hit.label };
  }
  return { kind: 'needFolder', usbPresent };
}

/** OFFLINE altındaki bir klasörün içeriği (SAF ya da dosya yolu). */
export function listOffline(offlinePath: string, sub: string): DirEntry[] {
  if (offlinePath.startsWith('content://')) return listOfflineSub(sub) ?? [];
  try {
    return Storage.listDir(`${offlinePath}/${sub}`);
  } catch {
    return [];
  }
}

export function listUsbModels(offlinePath: string): DirEntry[] {
  return listOffline(offlinePath, 'models').filter((e) => e.name.toLowerCase().endsWith('.gguf'));
}

export function formatBytes(n: number) {
  if (n >= 1e9) return (n / 1e9).toFixed(2).replace('.', ',') + ' GB';
  if (n >= 1e6) return (n / 1e6).toFixed(0) + ' MB';
  return Math.round(n / 1e3) + ' KB';
}

/**
 * Modeli (USB yolu ya da SAF content:// URI) dahili hafızaya kopyalar.
 * onProgress(0..1). İptal için dönen id ile cancelImport çağrılır.
 */
export async function importModel(
  src: string,
  onProgress: (fraction: number, copied: number, total: number) => void,
  idOut?: (id: string) => void,
): Promise<string> {
  const { name, size } = await Storage.statSource(src);
  const fileName = name && name.toLowerCase().endsWith('.gguf') ? name : (name || 'model') + '.gguf';
  const free = Storage.freeBytes(uriToPath(Paths.document.uri));
  if (size > 0 && free < size + 300e6) {
    throw new Error(`Telefonda yeterli yer yok. Gereken: ${formatBytes(size)}, boş: ${formatBytes(free)}.`);
  }
  const id = String(Date.now());
  idOut?.(id);
  const sub = Storage.addListener('onCopyProgress', (e) => {
    if (e.id === id) onProgress(e.total > 0 ? e.copied / e.total : 0, e.copied, e.total);
  });
  try {
    await Storage.copyFile(id, src, modelPath(fileName));
  } finally {
    sub.remove();
  }
  if (!getSetting('activeModel')) setActiveModel(fileName);
  return fileName;
}

export function cancelImport(id: string) {
  Storage.cancelCopy(id);
}

export function deleteModel(name: string) {
  Storage.deleteFile(modelPath(name));
  if (getSetting('activeModel') === name) setSetting('activeModel', null);
}
