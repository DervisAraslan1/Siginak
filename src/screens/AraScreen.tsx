import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Txt, tap } from '../components/ui';
import { Screen, TAB_BAR_SPACE } from '../components/Screen';
import { F, S, useTheme } from '../theme';
import {
  archiveById,
  closeArchive,
  openArchive,
  openFromFlash,
  restoreArchives,
  search,
  setSelected,
  shortTitle,
  suggest,
  useLibrary,
} from '../zim/library';
import type { SearchHit, Suggestion } from '../../modules/zim';

const stripTags = (s: string) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

export default function AraScreen() {
  const { t } = useTheme();
  const router = useRouter();
  const ins = useSafeAreaInsets();
  const lib = useLibrary();
  const [q, setQ] = useState('');
  const [sugs, setSugs] = useState<Suggestion[]>([]);
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [lastQ, setLastQ] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    restoreArchives();
  }, []);

  // Yazarken başlık önerileri (250 ms bekleyip)
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const term = q.trim();
    if (term.length < 2 || !lib.archives.length || term === lastQ) {
      setSugs([]);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        setSugs(await suggest(term, 4));
      } catch {
        setSugs([]);
      }
    }, 250);
  }, [q, lib.archives.length, lastQ]);

  const run = async (term = q) => {
    const s = term.trim();
    if (!s) return;
    setSugs([]);
    setBusy(true);
    setLastQ(s);
    const t0 = Date.now();
    try {
      const r = await search(s, 15);
      setHits(r);
      setElapsed(Date.now() - t0);
    } catch (e) {
      Alert.alert('Arama yapılamadı', String(e).replace(/^Error: /, ''));
    } finally {
      setBusy(false);
    }
  };

  const open = (archiveId: string, path: string, title: string) => {
    tap();
    router.push({ pathname: '/makale', params: { a: archiveId, p: path, t: title } });
  };

  const fromFlash = async () => {
    try {
      const r = await openFromFlash();
      if (r.failed.length) Alert.alert(`${r.opened} arşiv açıldı`, 'Açılamayanlar:\n' + r.failed.join('\n'));
    } catch (e) {
      Alert.alert('Flash’tan açılamadı', String(e).replace(/^Error: /, ''));
    }
  };

  const pick = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: false });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if (!a.name.toLowerCase().endsWith('.zim')) {
      Alert.alert('Geçersiz dosya', 'Lütfen .zim uzantılı bir dosya seç.');
      return;
    }
    try {
      await openArchive(a.uri);
    } catch (e) {
      Alert.alert('Açılamadı', String(e).replace(/^Error: /, ''));
    }
  };

  const toggle = (id: string) => {
    const sel = lib.selected.includes(id) ? lib.selected.filter((x) => x !== id) : [...lib.selected, id];
    setSelected(sel);
  };

  const askRemove = (id: string) =>
    Alert.alert('Arşiv kapatılsın mı?', `${archiveById(id)?.title ?? ''} listeden çıkarılır. Dosya silinmez.`, [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Kapat', style: 'destructive', onPress: () => closeArchive(id) },
    ]);

  if (!lib.archives.length) {
    return (
      <Screen title="Ara" subtitle="Çevrimdışı kütüphane">
        <Card style={{ gap: 16, paddingVertical: 26 }}>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 22,
              backgroundColor: t.primarySoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {lib.opening ? (
              <ActivityIndicator color={t.primary} />
            ) : (
              <Ionicons name="library-outline" size={30} color={t.primary} />
            )}
          </View>
          <Txt v="h1">{lib.opening ? 'Arşivler açılıyor…' : 'Kütüphane boş'}</Txt>
          <Txt dim>
            Wikipedia, WikiMed ve iFixit flash’ta. Dosyalar kopyalanmaz, flash’tan yerinde açılır; 50 GB’lık arşivler bile.
          </Txt>
          <Button title="Flash’taki arşivleri aç" icon="flash-outline" busy={lib.opening} onPress={fromFlash} />
          <Button title="Dosya seç (.zim)" kind="tonal" icon="document-outline" onPress={pick} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title="Ara" subtitle={`${lib.archives.length} arşiv · çevrimdışı`} scroll={false}>
      <View style={{ paddingHorizontal: S.pad, gap: 12, paddingBottom: 6 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: t.surface2,
            borderRadius: 30,
            borderWidth: 1,
            borderColor: t.borderStrong,
            paddingLeft: 18,
            paddingRight: 6,
            height: 60,
          }}
        >
          <Ionicons name="search" size={22} color={t.textDim} />
          <TextInput
            value={q}
            onChangeText={setQ}
            onSubmitEditing={() => run()}
            returnKeyType="search"
            placeholder="Ne arıyorsun? (ör. yanık)"
            placeholderTextColor={t.textFaint}
            cursorColor={t.primary}
            style={{ flex: 1, color: t.text, fontFamily: F.regular, fontSize: S.font }}
          />
          {q ? (
            <Pressable
              hitSlop={10}
              accessibilityLabel="Temizle"
              onPress={() => {
                setQ('');
                setHits(null);
                setSugs([]);
                setLastQ('');
              }}
              style={{ padding: 8 }}
            >
              <Ionicons name="close-circle" size={22} color={t.textFaint} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => run()}
            accessibilityLabel="Ara"
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: t.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {busy ? (
              <ActivityIndicator color={t.onPrimary} />
            ) : (
              <Ionicons name="arrow-forward" size={22} color={t.onPrimary} />
            )}
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="Tümü" active={!lib.selected.length} onPress={() => setSelected([])} />
          {lib.archives.map((a) => (
            <Pressable key={a.id} onLongPress={() => askRemove(a.id)}>
              <Chip label={shortTitle(a)} active={lib.selected.includes(a.id)} onPress={() => toggle(a.id)} />
            </Pressable>
          ))}
          <Chip label="Ekle" icon="add" onPress={pick} />
        </ScrollView>
      </View>

      {sugs.length > 0 && (
        <View
          style={{
            marginHorizontal: S.pad,
            marginTop: 4,
            backgroundColor: t.surface,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: t.border,
            overflow: 'hidden',
          }}
        >
          {sugs.map((s, i) => (
            <Pressable
              key={s.archiveId + s.path}
              onPress={() => open(s.archiveId, s.path, s.title)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingHorizontal: 16,
                minHeight: 56,
                backgroundColor: pressed ? t.surface2 : 'transparent',
                borderTopWidth: i ? 1 : 0,
                borderTopColor: t.border,
              })}
            >
              <Ionicons name="document-text-outline" size={19} color={t.textDim} />
              <Txt v="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                {s.title}
              </Txt>
              <Txt v="label" faint>
                {shortTitle(archiveById(s.archiveId))}
              </Txt>
            </Pressable>
          ))}
        </View>
      )}

      <FlatList
        data={hits ?? []}
        keyExtractor={(h) => h.archiveId + h.path}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: S.pad, gap: 10, paddingBottom: TAB_BAR_SPACE + ins.bottom + 20 }}
        ListHeaderComponent={
          hits ? (
            <Txt v="small" dim style={{ paddingHorizontal: 4, paddingBottom: 4 }}>
              “{lastQ}” · {hits.length} sonuç
              {elapsed !== null ? ` · ${(elapsed / 1000).toFixed(1).replace('.', ',')} sn` : ''}
            </Txt>
          ) : undefined
        }
        ListEmptyComponent={
          hits ? (
            <Card>
              <Txt v="h2">Sonuç yok</Txt>
              <Txt dim>Farklı kelimeler dene. WikiMed ve İngilizce Wikipedia için İngilizce aramak daha çok sonuç verir.</Txt>
            </Card>
          ) : (
            <View style={{ gap: 10, paddingTop: 8 }}>
              <Txt v="h2">Hızlı aramalar</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {['İlk yardım', 'Yanık', 'Kanama', 'Su arıtma', 'Deprem', 'Hipotermi', 'burn', 'CPR'].map((k) => (
                  <Chip
                    key={k}
                    label={k}
                    onPress={() => {
                      setQ(k);
                      run(k);
                    }}
                  />
                ))}
              </View>
            </View>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => open(item.archiveId, item.path, item.title)}
            style={({ pressed }) => ({
              backgroundColor: t.surface,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: t.border,
              padding: 16,
              gap: 6,
              transform: [{ scale: pressed ? 0.985 : 1 }],
            })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Txt v="h2" numberOfLines={2} style={{ flex: 1 }}>
                {item.title}
              </Txt>
              <View style={{ backgroundColor: t.primarySoft, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 }}>
                <Txt v="label" color={t.primary}>
                  {shortTitle(archiveById(item.archiveId))}
                </Txt>
              </View>
            </View>
            {item.snippet ? (
              <Txt v="small" dim numberOfLines={3}>
                {stripTags(item.snippet)}
              </Txt>
            ) : null}
          </Pressable>
        )}
      />
    </Screen>
  );
}
