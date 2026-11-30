import { NativeModule, requireNativeModule } from 'expo';

export type CopyProgress = { id: string; copied: number; total: number };

export type Volume = {
  label: string;
  uuid: string;
  removable: boolean;
  primary: boolean;
  state: string;
  path: string;
  /** Birimin kökünde OFFLINE klasörü varsa tam yolu, yoksa boş. */
  offlinePath: string;
};

export type DirEntry = { name: string; path: string; isDir: boolean; size: number };

export type MemoryStats = {
  totalMB: number;
  availMB: number;
  lowMemory: boolean;
  appPssMB: number;
  nativeHeapMB: number;
};

type Events = { onCopyProgress: (e: CopyProgress) => void };

declare class StorageModuleType extends NativeModule<Events> {
  hasAllFilesAccess(): boolean;
  requestAllFilesAccess(): void;
  listVolumes(): Volume[];
  listDir(path: string): DirEntry[];
  freeBytes(path: string): number;
  statSource(src: string): Promise<{ name: string; size: number }>;
  copyFile(id: string, src: string, destPath: string): Promise<string>;
  cancelCopy(id: string): void;
  deleteFile(path: string): boolean;
  memoryStats(): MemoryStats;
  /** Fener; flaş yoksa false */
  setTorch(on: boolean): boolean;
}

export default requireNativeModule<StorageModuleType>('StorageModule');
