import { useCallback, useRef, useState } from 'react';
import { Alert, AppState, Pressable, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, ListRow, ProgressBar, Section, Txt, tap } from '../components/ui';
import { Screen } from '../components/Screen';
import { F, S, THEME_LIST, alpha, useTheme, type Tokens } from '../theme';
import Storage, { type DirEntry } from '../../modules/storage';
import {
  cancelImport,
  deleteModel,
  formatBytes,
  getActiveModel,
  importModel,
  listInstalledModels,
  listUsbModels,
  mmprojFor,
  modelPath,
  scanUsb,
  setActiveModel,
  type UsbScan,
} from '../llm/modelStore';
import { DEFAULT_GPU_MODE, isBatteryMode, loadModel, unloadModel, useEngine } from '../llm/engine';
import { closeArchive, shortTitle, useLibrary } from '../zim/library';
import { getMapFile, mapsDir } from '../maps/offline';
import { modelsDir } from '../llm/modelStore';
import { getSetting, setSetting } from '../db/db';
import { pickOfflineFolder } from '../storage/offline';

type CopyState = { name: string; fraction: number; copied: number; total: number; id?: string } | null;

/** Tema önizleme kartı: paletin hapları üst üste, gönderilen görsellerdeki gibi. */
function ThemeCard({ th, selected, onPress }: { th: Tokens; selected: boolean; onPress: () => void }) {
  const { t } = useTheme();
  const pills = [th.swatch[1], th.swatch[2], th.swatch[3], th.swatch[4], th.swatch[5]];
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${th.name} teması`}
      style={({ pressed }) => ({ flex: 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}
    >
      <View
        style={{
          backgroundColor: th.bg,
          borderRadius: 24,
          padding: 14,
          gap: 12,
          borderWidth: 2,
          borderColor: selected ? th.primary : t.border,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            position: 'absolute',
            top: -60,
            left: 10,
            right: 10,
            height: 120,
            borderRadius: 60,
            backgroundColor: alpha(th.glow, 0.28),
          }}
        />
        <View style={{ height: 112, justifyContent: 'center' }}>
          {pills.map((c, i) => (
            <View
              key={i}
              style={{
                height: 30,
                borderRadius: 15,
                backgroundColor: c,
                marginTop: i === 0 ? 0 : -10,
                borderTopWidth: 1,
                borderTopColor: 'rgba(255,255,255,0.08)',
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt v="bodyStrong" color={th.text}>
            {th.name}
          </Txt>
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: selected ? th.primary : 'transparent',
              borderWidth: selected ? 0 : 2,
              borderColor: alpha(th.secondary, 0.4),
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {selected && <Ionicons name="checkmark" size={17} color={th.onPrimary} />}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

export default function AyarlarScreen() {
  const { t, setTheme } = useTheme();
  const eng = useEngine();
  const [installed, setInstalled] = useState<DirEntry[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [usb, setUsb] = useState<UsbScan | null>(null);
  const [usbModels, setUsbModels] = useState<ReturnType<typeof listUsbModels>>([]);
  const [copy, setCopy] = useState<CopyState>(null);
  const [gpuMode, setGpuMode] = useState(getSetting('gpuMode') ?? DEFAULT_GPU_MODE);
  const copyId = useRef<string | undefined>(undefined);
  const [battery, setBattery] = useState(isBatteryMode());
  const [mapFile, setMapFile] = useState(getMapFile());
  const lib = useLibrary();

  const toggleBattery = async () => {
    tap();
    const next = !battery;
    setSetting('batteryMode', next ? '1' : '0');
    setBattery(next);
    // Bağlam boyutu değişti: model yeniden yüklenir
    if (active && eng.status === 'ready') {
      await unloadModel();
      await loadModel(modelPath(active), mmprojFor(active));
    }
  };

  const removeMap = () => {
    if (!mapFile) return;
    Alert.alert('Harita silinsin mi?', 'Türkiye haritası telefondan silinir (~900 MB yer açılır). Flash’tan yeniden kopyalanabilir.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          Storage.deleteFile(mapFile);
          setMapFile(null);
        },
      },
    ]);
  };

  const refresh = useCallback(() => {
    setMapFile(getMapFile());
    setInstalled(listInstalledModels());
    setActive(getActiveModel());
    const s = scanUsb();
    setUsb(s);
    setUsbModels(s.kind === 'found' ? listUsbModels(s.offlinePath) : []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
      // İzin ekranından dönünce yeniden tara
      const sub = AppState.addEventListener('change', (st) => {
        if (st === 'active') refresh();
      });
      return () => sub.remove();
    }, [refresh]),
  );

  const doImport = async (src: string, label: string, mmproj?: DirEntry) => {
    if (copy) return;
    setCopy({ name: label, fraction: 0, copied: 0, total: 0 });
    try {
      const name = await importModel(
        src,
        (fraction, copied, total) => setCopy({ name: label, fraction, copied, total, id: copyId.current }),
        (id) => {
          copyId.current = id;
        },
      );
      // Görüntü kodlayıcısı (mmproj) varsa onu da kopyala: fotoğraf desteği için gerekli
      if (mmproj && !mmprojFor(name)) {
        const mlabel = 'Görüntü desteği: ' + mmproj.name;
        await importModel(
          mmproj.path,
          (fraction, copied, total) => setCopy({ name: mlabel, fraction, copied, total, id: copyId.current }),
          (id) => {
            copyId.current = id;
          },
        );
      }
      Alert.alert(
        'Model hazır',
        `${name} telefona kopyalandı${mmproj ? ' (fotoğraf desteğiyle)' : ''}. Artık flash’sız da çalışır.`,
      );
    } catch (e) {
      const msg = String(e);
      if (!msg.includes('iptal')) Alert.alert('Kopyalanamadı', msg.replace(/^Error: /, ''));
    } finally {
      setCopy(null);
      copyId.current = undefined;
      refresh();
    }
  };

  const pickFile = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: false, multiple: false });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if (!a.name.toLowerCase().endsWith('.gguf')) {
      Alert.alert('Geçersiz dosya', 'Lütfen .gguf uzantılı bir model dosyası seç.');
      return;
    }
    doImport(a.uri, a.name);
  };

  const choose = async (name: string) => {
    setActiveModel(name);
    setActive(name);
    await loadModel(modelPath(name), mmprojFor(name));
  };

  const remove = (name: string) => {
    Alert.alert('Model silinsin mi?', `${name} telefondan silinecek. Flash’taki kopyası durur.`, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: async () => {
          if (eng.modelPath === modelPath(name)) await unloadModel();
          deleteModel(name);
          refresh();
        },
      },
    ]);
  };

  const setGpu = async (m: string) => {
    setSetting('gpuMode', m);
    setGpuMode(m);
    if (active) {
      await unloadModel();
      await loadModel(modelPath(active), mmprojFor(active));
    }
  };

  let mem: ReturnType<typeof Storage.memoryStats> | null = null;
  try {
    mem = Storage.memoryStats();
  } catch {}

  const engineSub =
    eng.status === 'ready' || eng.status === 'generating'
      ? `Hazır · ${eng.backend}${eng.loadMs ? ` · ${(eng.loadMs / 1000).toFixed(1).replace('.', ',')} sn` : ''}`
      : eng.status === 'loading'
        ? `Yükleniyor · %${Math.round(eng.loadProgress * 100)}`
        : eng.status === 'error'
          ? 'Yüklenemedi'
          : 'Yüklü değil';

  const themeRows = [THEME_LIST.slice(0, 2), THEME_LIST.slice(2, 4)];

  return (
    <Screen title="Ayarlar" subtitle="Sığınak 0.1">
      <Section title="Görünüm">
        {themeRows.map((row, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: S.gap }}>
            {row.map((th) => (
              <ThemeCard key={th.id} th={th} selected={th.id === t.id} onPress={() => setTheme(th.id)} />
            ))}
          </View>
        ))}
      </Section>

      <Section title="Yapay zekâ modeli">
        <Card style={{ gap: 10, padding: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6, paddingTop: 4 }}>
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor:
                  eng.status === 'ready' || eng.status === 'generating' ? t.ok : eng.status === 'error' ? t.danger : t.warn,
              }}
            />
            <Txt v="small" dim>
              {engineSub}
            </Txt>
          </View>
          {installed.length === 0 && (
            <Txt dim style={{ paddingHorizontal: 6 }}>
              Telefonda model yok. Aşağıdan flash’tan kopyala.
            </Txt>
          )}
          {installed.map((m) => (
            <ListRow
              key={m.name}
              icon="sparkles"
              title={m.name.replace('.gguf', '')}
              sub={`${formatBytes(m.size)}${m.name === active ? ' · etkin' : ' · seçmek için dokun'}`}
              selected={m.name === active}
              onPress={() => choose(m.name)}
              right={
                <Pressable hitSlop={12} onPress={() => remove(m.name)} accessibilityLabel="Modeli sil" style={{ padding: 6 }}>
                  <Ionicons name="trash-outline" size={22} color={t.textDim} />
                </Pressable>
              }
            />
          ))}
        </Card>
      </Section>

      <Section title="Flash (OFFLINE)">
        <Card style={{ gap: 12 }}>
          {copy ? (
            <View style={{ gap: 12 }}>
              <Txt v="bodyStrong">Kopyalanıyor</Txt>
              <Txt v="small" dim numberOfLines={1}>
                {copy.name}
              </Txt>
              <ProgressBar value={copy.fraction} />
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt v="h2" color={t.primary}>
                  %{Math.round(copy.fraction * 100)}
                </Txt>
                <Txt v="small" dim>
                  {formatBytes(copy.copied)}
                  {copy.total > 0 ? ` / ${formatBytes(copy.total)}` : ''}
                </Txt>
              </View>
              <Button
                title="İptal et"
                kind="ghost"
                icon="close"
                onPress={() => {
                  if (copy.id) cancelImport(copy.id);
                }}
              />
            </View>
          ) : usb?.kind === 'needFolder' ? (
            <>
              <ListRow
                icon="folder-open-outline"
                title={usb.usbPresent ? 'Flash takılı · klasörü seç' : 'OFFLINE klasörünü seç'}
                sub="Açılan ekranda flash’ı, sonra OFFLINE klasörünü seç ve “Bu klasörü kullan”a bas. Bir kez yeterli."
              />
              <Button
                title="Klasörü seç"
                icon="folder-outline"
                onPress={async () => {
                  try {
                    await pickOfflineFolder();
                  } catch (e) {
                    if (!String(e).includes('cancel')) Alert.alert('Klasör seçilemedi', String(e).replace(/^Error: /, ''));
                  }
                  refresh();
                }}
              />
            </>
          ) : usb?.kind === 'needPermission' ? (
            <>
              <ListRow icon="lock-closed-outline" title="Dosya erişim izni gerekli" sub="Flash’ı otomatik bulmak için “Tüm dosyalara erişim” iznini aç, sonra geri dön." />
              <Button title="İzin ver" icon="key-outline" onPress={() => Storage.requestAllFilesAccess()} />
            </>
          ) : usb?.kind === 'noUsb' ? (
            <ListRow icon="flash-off-outline" title="Flash takılı değil" sub="OTG ile tak, sonra yeniden tara." />
          ) : usb?.kind === 'noOffline' ? (
            <ListRow icon="folder-open-outline" title="OFFLINE klasörü yok" sub="Takılı USB’de OFFLINE klasörü bulunamadı." />
          ) : usb?.kind === 'found' ? (
            <>
              <ListRow icon="checkmark-circle" title={`Bulundu: ${usb.label}`} sub={usb.offlinePath} selected />
              {usbModels.length === 0 && <Txt dim>models/ klasöründe .gguf yok.</Txt>}
              {usbModels.map((m) => {
                const has = installed.some((i) => i.name === m.name && i.size === m.size);
                return (
                  <ListRow
                    key={m.path}
                    icon="cube-outline"
                    title={m.name.replace('.gguf', '')}
                    sub={`${formatBytes(m.size)}${has ? ' · telefonda var' : ''}`}
                    right={
                      has ? (
                        <Ionicons name="checkmark-done" size={24} color={t.ok} />
                      ) : (
                        <Button title="Kopyala" size="md" onPress={() => doImport(m.path, m.name, m.mmproj)} />
                      )
                    }
                  />
                );
              })}
            </>
          ) : null}
          {!copy && (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="Yeniden tara" kind="tonal" icon="refresh" size="md" onPress={refresh} style={{ flex: 1 }} />
              <Button title="Dosya seç" kind="tonal" icon="document-outline" size="md" onPress={pickFile} style={{ flex: 1 }} />
            </View>
          )}
        </Card>
      </Section>

      <Section title="Hesaplama">
        <Card style={{ gap: 12 }}>
          <Txt v="small" dim>
            GPU (Adreno) bu telefonda en hızlısı: ~13 token/sn. Karma mod GPU, NPU ve CPU’yu birlikte dener; CPU en
            uyumlu ama yavaş.
          </Txt>
          <View style={{ flexDirection: 'row', backgroundColor: t.bg, borderRadius: 30, padding: 5, gap: 5 }}>
            {[
              ['gpu', 'GPU'],
              ['auto', 'Karma'],
              ['cpu', 'CPU'],
            ].map(([k, l]) => {
              const on = gpuMode === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    tap();
                    setGpu(k);
                  }}
                  style={{
                    flex: 1,
                    height: 50,
                    borderRadius: 25,
                    backgroundColor: on ? t.primary : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Txt style={{ fontFamily: F.semibold }} color={on ? t.onPrimary : t.textDim}>
                    {l}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </Card>
      </Section>

      <Section title="Pil">
        <ListRow
          icon={battery ? 'battery-charging' : 'battery-half-outline'}
          title={battery ? 'Pil modu açık' : 'Pil modu'}
          sub="Kısa cevap ve kısa bağlam; uygulama 2 dakikadan uzun arka planda kalırsa model bellekten çıkar."
          selected={battery}
          onPress={toggleBattery}
        />
      </Section>

      <Section title="Depolama">
        <Card style={{ gap: 12 }}>
          {(() => {
            const sum = (dir: string) => {
              try {
                return Storage.listDir(dir).reduce((a, e) => a + e.size, 0);
              } catch {
                return 0;
              }
            };
            let free = 0;
            try {
              free = Storage.freeBytes(modelsDir.replace(/\/models$/, ''));
            } catch {}
            const rows: [string, string][] = [
              ['Modeller', formatBytes(sum(modelsDir))],
              ['Harita', formatBytes(sum(mapsDir))],
              ['Boş alan', formatBytes(free)],
            ];
            return (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {rows.map(([k, v]) => (
                  <View key={k} style={{ flex: 1, gap: 2 }}>
                    <Txt v="h2">{v}</Txt>
                    <Txt v="small" dim>{k}</Txt>
                  </View>
                ))}
              </View>
            );
          })()}
          {lib.archives.map((a) => (
            <ListRow
              key={a.id}
              icon="library-outline"
              title={shortTitle(a)}
              sub={`${formatBytes(a.size)} · ${a.source.startsWith('content://') ? 'flash’tan okunuyor' : 'telefonda'}`}
              right={
                <Pressable hitSlop={12} accessibilityLabel="Kapat" onPress={() => { tap(); closeArchive(a.id); }}>
                  <Ionicons name="close-circle-outline" size={26} color={t.textDim} />
                </Pressable>
              }
            />
          ))}
          {mapFile ? (
            <ListRow
              icon="map-outline"
              title="Türkiye haritası"
              sub={mapFile.split('/').pop()}
              right={
                <Pressable hitSlop={12} accessibilityLabel="Haritayı sil" onPress={removeMap}>
                  <Ionicons name="trash-outline" size={24} color={t.danger} />
                </Pressable>
              }
            />
          ) : (
            <Txt v="small" dim>Harita yüklü değil — Harita sekmesinden flash’tan kopyalanır.</Txt>
          )}
        </Card>
      </Section>

      {mem && (
        <Section title="Cihaz">
          <Card style={{ flexDirection: 'row', gap: 12 }}>
            {[
              ['Uygulama', `${(mem.appPssMB / 1024).toFixed(1).replace('.', ',')} GB`],
              ['Boş RAM', `${(mem.availMB / 1024).toFixed(1).replace('.', ',')} GB`],
              ['Toplam', `${Math.round(mem.totalMB / 1024)} GB`],
            ].map(([k, v]) => (
              <View key={k} style={{ flex: 1, gap: 2 }}>
                <Txt v="h1">{v}</Txt>
                <Txt v="small" dim>
                  {k}
                </Txt>
              </View>
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
