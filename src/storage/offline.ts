import { Directory, File } from 'expo-file-system';
import { getSetting, setSetting } from '../db/db';

/**
 * Flash'taki OFFLINE klasörüne SAF (Storage Access Framework) ile erişim.
 * Android 17'de "Tüm dosyalara erişim" izni USB OTG birimini dosya yolundan göstermiyor
 * (/storage/<uuid> boş dönüyor; denendi). Kullanıcı klasörü bir kez seçer, izin kalıcıdır;
 * dosyalar content:// URI ile okunur (ZIM: URI → ParcelFileDescriptor → fd, kopyalanmaz).
 */

export type OfflineEntry = { name: string; path: string; size: number; isDir: boolean };

/** expo-file-system SAF'ta name olarak belge kimliğini veriyor ("5436-C69D:kiwix/a.zim"); son parçayı al. */
const baseName = (n: string) => (n.split(':').pop() ?? n).split('/').filter(Boolean).pop() ?? n;

export function getOfflineTree(): string | null {
  return getSetting('offlineTree');
}

/** Sistem klasör seçicisini açar; seçilen klasör OFFLINE (ya da içinde models/kiwix olan) olmalı. */
export async function pickOfflineFolder(): Promise<string> {
  const dir = await Directory.pickDirectoryAsync();
  const kids = dir.list().map((e) => baseName(e.name).toLowerCase());
  if (!kids.includes('models') && !kids.includes('kiwix') && !kids.includes('maps')) {
    throw new Error('Seçilen klasörde models/ ya da kiwix/ yok. Flash’taki OFFLINE klasörünü seç.');
  }
  setSetting('offlineTree', dir.uri);
  return dir.uri;
}

export function forgetOfflineFolder() {
  setSetting('offlineTree', null);
}

/** Kayıtlı OFFLINE klasörünün alt klasörünü listeler. Flash takılı değilse ya da izin yoksa null. */
export function listOfflineSub(sub: string): OfflineEntry[] | null {
  const tree = getOfflineTree();
  if (!tree) return null;
  try {
    const root = new Directory(tree);
    const child = root.list().find((e) => e instanceof Directory && baseName(e.name).toLowerCase() === sub) as
      | Directory
      | undefined;
    if (!child) return [];
    return child.list().map((e) => ({
      name: baseName(e.name),
      path: e.uri,
      size: e instanceof File ? (e.size ?? 0) : 0,
      isDir: e instanceof Directory,
    }));
  } catch {
    return null;
  }
}

/** Kayıtlı klasöre şu an erişilebiliyor mu (flash takılı mı)? */
export function offlineReachable(): boolean {
  const tree = getOfflineTree();
  if (!tree) return false;
  try {
    new Directory(tree).list();
    return true;
  } catch {
    return false;
  }
}
