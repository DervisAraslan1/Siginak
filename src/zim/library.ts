import { useSyncExternalStore } from 'react';
import Zim, { type ArchiveInfo, type SearchHit, type Suggestion } from '../../modules/zim';
import { getSetting, setSetting } from '../db/db';
import { listOffline, scanUsb } from '../llm/modelStore';
import { pickOfflineFolder } from '../storage/offline';

/**
 * Açık ZIM arşivleri. Kaynaklar (yol ya da content:// URI) settings.zimSources'ta saklanır ve
 * uygulama açılınca yeniden açılır. Dosyalar kopyalanmaz; flash takılı değilse o arşiv atlanır.
 */

type State = {
  archives: ArchiveInfo[];
  /** Aramada seçili arşiv kimlikleri (boş = hepsi) */
  selected: string[];
  opening: boolean;
  error: string | null;
};

let state: State = { archives: [], selected: [], opening: false, error: null };
const listeners = new Set<() => void>();
function set(p: Partial<State>) {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}
export function useLibrary() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

function sources(): string[] {
  try {
    return JSON.parse(getSetting('zimSources') ?? '[]');
  } catch {
    return [];
  }
}
function saveSources(list: string[]) {
  setSetting('zimSources', JSON.stringify([...new Set(list)]));
}

function refreshList() {
  const archives = Zim.listArchives().sort((a, b) => a.title.localeCompare(b.title, 'tr'));
  const ids = new Set(archives.map((a) => a.id));
  set({ archives, selected: state.selected.filter((s) => ids.has(s)) });
}

export async function openArchive(src: string): Promise<ArchiveInfo> {
  const info = await Zim.openArchive(src);
  saveSources([...sources(), src]);
  refreshList();
  return info;
}

export function closeArchive(id: string) {
  const a = state.archives.find((x) => x.id === id);
  Zim.closeArchive(id);
  if (a) saveSources(sources().filter((s) => s !== a.source));
  refreshList();
}

/**
 * Flash'taki OFFLINE/kiwix içindeki tüm .zim dosyalarını açar (SAF URI → fd; kopyalama yok).
 * OFFLINE klasörü henüz seçilmediyse önce sistem klasör seçicisini açar.
 */
export async function openFromFlash(): Promise<{ opened: number; failed: string[] }> {
  let scan = scanUsb();
  if (scan.kind === 'needFolder') {
    await pickOfflineFolder();
    scan = scanUsb();
  }
  if (scan.kind !== 'found') throw new Error(scanMessage(scan.kind));
  const files = listOffline(scan.offlinePath, 'kiwix').filter((f) => f.name.toLowerCase().endsWith('.zim'));
  if (!files.length) throw new Error('Flash’ta OFFLINE/kiwix klasöründe .zim dosyası yok.');
  set({ opening: true, error: null });
  let opened = 0;
  const failed: string[] = [];
  for (const f of files) {
    try {
      await openArchive(f.path);
      opened++;
    } catch (e) {
      failed.push(`${f.name}: ${String(e).replace(/^Error: /, '')}`);
    }
  }
  set({ opening: false });
  return { opened, failed };
}

export function scanMessage(kind: string) {
  return kind === 'needPermission' || kind === 'needFolder'
    ? 'Flash’taki OFFLINE klasörünü seçmen gerekiyor.'
    : kind === 'noUsb'
      ? 'Flash takılı değil. OTG ile tak ve tekrar dene.'
      : 'Takılı USB’de OFFLINE klasörü bulunamadı.';
}

let restored = false;
/** Uygulama açılışında önceki arşivleri yeniden açar (bulunamayanlar sessizce atlanır, listeden silinmez). */
export async function restoreArchives() {
  if (restored) return;
  restored = true;
  const list = sources();
  console.log('[Siginak/ZIM] geri yukleme', list.length);
  if (!list.length) return;
  set({ opening: true });
  for (const s of list) {
    try {
      await Zim.openArchive(s);
    } catch (e) {
      console.log('[Siginak/ZIM] acilamadi', s.slice(-60), String(e));
    }
  }
  refreshList();
  set({ opening: false });
}

export function setSelected(ids: string[]) {
  set({ selected: ids });
}

export async function search(q: string, limit = 20): Promise<SearchHit[]> {
  return Zim.search(q, limit, state.selected.length ? state.selected : null);
}

export async function suggest(q: string, limit = 6): Promise<Suggestion[]> {
  return Zim.suggest(q, limit, state.selected.length ? state.selected : null);
}

let base: string | null = null;
export function articleUrl(archiveId: string, path: string) {
  if (!base) base = Zim.startServer();
  return `${base}/${archiveId}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export function archiveById(id: string) {
  return state.archives.find((a) => a.id === id);
}

/** "Wikipedia", "WikiMed" gibi kısa ad (çip ve rozetler için). */
export function shortTitle(a: ArchiveInfo | undefined) {
  if (!a) return '';
  const t = a.title || a.name;
  if (/medicine|wikimed/i.test(a.name + t)) return 'WikiMed';
  if (/ifixit/i.test(a.name + t)) return 'iFixit';
  if (/wikipedia|vikipedi/i.test(a.name + t)) return a.language.startsWith('tur') ? 'Vikipedi' : 'Wikipedia EN';
  return t.length > 18 ? t.slice(0, 17) + '…' : t;
}
