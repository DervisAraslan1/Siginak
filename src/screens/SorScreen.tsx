import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Image, Pressable, ScrollView, TextInput, View } from 'react-native';
import { pickImage } from '../llm/vision';
import { Markdown } from '../components/Markdown';
import { answerWithSources, type RagStage, type Source } from '../rag/rag';
import { useLibrary } from '../zim/library';
import { getSetting, setSetting } from '../db/db';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, Chip, IconButton, ProgressBar, Txt, tap } from '../components/ui';
import { Screen, TAB_BAR_SPACE } from '../components/Screen';
import { F, S, useTheme } from '../theme';
import { chat, loadModel, stopGeneration, useEngine, type ChatMsg } from '../llm/engine';
import { getActiveModel, mmprojFor, modelPath } from '../llm/modelStore';
import { addMessage, clearMessages, loadMessages } from '../db/db';
import Storage from '../../modules/storage';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';

type Msg = { id: string; role: 'user' | 'assistant'; content: string; image?: string | null; sources?: Source[] };

const STAGE_TEXT: Record<RagStage, string> = {
  query: 'Soru anlaşılıyor…',
  search: 'Kaynaklarda aranıyor…',
  read: 'Makaleler okunuyor…',
  answer: 'Kaynaklara göre yazıyor…',
};

function parseSources(s: string | null): Source[] | undefined {
  if (!s) return undefined;
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

const SUGGESTIONS = [
  'Yanık nasıl tedavi edilir?',
  'İçme suyu nasıl arıtılır?',
  'Deprem çantasında neler olmalı?',
  'Hipotermi belirtileri neler?',
];

// Bağlam penceresine sığması için son mesajları gönder (yaklaşık karakter bütçesi).
function trimHistory(msgs: Msg[], maxChars = 6000): ChatMsg[] {
  const out: ChatMsg[] = [];
  let used = 0;
  for (let i = msgs.length - 1; i >= 0; i--) {
    used += msgs[i].content.length;
    if (used > maxChars && out.length) break;
    out.unshift({ role: msgs[i].role, content: msgs[i].content, image: msgs[i].image });
  }
  return out;
}

function shortModel(name: string) {
  const m = name.match(/Qwen(3(?:\.5)?)-(?:VL-)?(\d+(?:\.\d+)?B)/i);
  return m ? `Qwen${m[1]} ${m[2]}` : name.replace('.gguf', '').slice(0, 18);
}

export default function SorScreen() {
  const { t } = useTheme();
  const router = useRouter();
  const ins = useSafeAreaInsets();
  const eng = useEngine();
  const kb = useKeyboardHeight();
  const [active, setActive] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>(() =>
    loadMessages().map((m) => ({
      id: String(m.id),
      role: m.role,
      content: m.content,
      image: m.image,
      sources: parseSources(m.sources),
    })),
  );
  const lib = useLibrary();
  const [mode, setModeState] = useState<'kaynakli' | 'serbest'>(
    (getSetting('ragMode') as 'kaynakli' | 'serbest') ?? 'kaynakli',
  );
  const setMode = (m: 'kaynakli' | 'serbest') => {
    setSetting('ragMode', m);
    setModeState(m);
  };
  const [stage, setStage] = useState<RagStage | null>(null);
  const ragReady = lib.archives.length > 0;
  const [input, setInput] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [streaming, setStreaming] = useState('');
  const [ram, setRam] = useState<number | null>(null);
  const listRef = useRef<FlatList<Msg>>(null);

  useFocusEffect(
    useCallback(() => {
      setActive(getActiveModel());
    }, []),
  );

  useEffect(() => {
    if (active && eng.modelPath !== modelPath(active) && eng.status !== 'loading' && eng.status !== 'generating') {
      loadModel(modelPath(active), mmprojFor(active));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, eng.modelPath]); // pil modunda boşaltılan model geri yüklenir

  useEffect(() => {
    const upd = () => {
      try {
        setRam(Storage.memoryStats().appPssMB);
      } catch {}
    };
    upd();
    const id = setInterval(upd, 4000);
    return () => clearInterval(id);
  }, []);

  const attach = () =>
    Alert.alert('Fotoğraf ekle', 'Yara, ilaç kutusu, bitki, tabela… Fotoğrafı yorumlayıp soruna cevap verir.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Galeri', onPress: () => takeImage('library') },
      { text: 'Kamera', onPress: () => takeImage('camera') },
    ]);

  const takeImage = async (src: 'camera' | 'library') => {
    try {
      const p = await pickImage(src);
      if (p) setPending(p);
    } catch (e) {
      Alert.alert('Fotoğraf alınamadı', String(e).replace(/^Error: /, ''));
    }
  };

  const send = async (text?: string) => {
    const img = text ? null : pending;
    const q = (text ?? input).trim() || (img ? 'Bu fotoğrafta ne görüyorsun? Ne yapmalıyım?' : '');
    if (!q || eng.status !== 'ready') return;
    setInput('');
    setPending(null);
    const id = addMessage('user', q, img);
    const next: Msg[] = [...msgs, { id: String(id), role: 'user', content: q, image: img }];
    setMsgs(next);
    setStreaming('');
    try {
      // Fotoğraflı sorular ve arşiv yokken serbest; aksi halde seçili moda göre kaynaklı
      const useRag = mode === 'kaynakli' && !img && ragReady;
      let answer: string;
      let sources: Source[] | undefined;
      if (useRag) {
        const r = await answerWithSources(q, (s) => setStreaming(s), setStage, trimHistory(msgs));
        answer = r.text || '(boş cevap)';
        sources = r.sources;
      } else {
        answer = (await chat(trimHistory(next), (s) => setStreaming(s))) || '(boş cevap)';
      }
      const aid = addMessage('assistant', answer, null, sources);
      setMsgs((m) => [...m, { id: String(aid), role: 'assistant', content: answer, sources }]);
    } catch (e) {
      setMsgs((m) => [
        ...m,
        { id: 'err' + Date.now(), role: 'assistant', content: 'Bir hata oldu: ' + String(e).replace(/^Error: /, '') },
      ]);
    } finally {
      setStage(null);
      setStreaming('');
      // Son balon yerleştikten sonra en alta kaydır (yazma alanının altında kalmasın).
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 200);
    }
  };

  const askClear = () =>
    Alert.alert('Sohbet silinsin mi?', 'Bu cihazdaki tüm sohbet geçmişi silinecek.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          clearMessages();
          setMsgs([]);
        },
      },
    ]);

  if (!active) {
    return (
      <Screen title="Sor" subtitle="Çevrimdışı asistan">
        <Card style={{ gap: 16, paddingVertical: 28 }}>
          <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="hardware-chip-outline" size={32} color={t.primary} />
          </View>
          <Txt v="h1">Henüz model yok</Txt>
          <Txt dim>Yapay zekâ telefonda, internetsiz çalışır. Flash’ı tak ve Ayarlar’dan modeli telefona kopyala.</Txt>
          <Button title="Modeli kur" icon="arrow-forward" onPress={() => router.navigate('/ayarlar')} />
        </Card>
      </Screen>
    );
  }

  const generating = eng.status === 'generating';
  const data: Msg[] = streaming ? [...msgs, { id: 'stream', role: 'assistant', content: streaming + ' ▍' }] : msgs;
  // Yazma alanı düzenin içinde: altında klavye ya da sekme çubuğu kadar boşluk; liste yazma alanının ÜSTÜNDE biter.
  const bottomSpace = kb > 0 ? kb + 8 : TAB_BAR_SPACE + ins.bottom;
  const statusLine =
    eng.status === 'loading'
      ? `Model yükleniyor · %${Math.round(eng.loadProgress * 100)}`
      : eng.status === 'error'
        ? 'Model yüklenemedi'
        : generating
          ? stage
            ? STAGE_TEXT[stage]
            : 'Yazıyor…'
          : 'Çevrimdışı · hazır';

  return (
    <Screen
      title="Sor"
      subtitle={statusLine}
      scroll={false}
      right={msgs.length > 0 && !generating ? <IconButton icon="trash-outline" label="Sohbeti sil" onPress={askClear} size={48} /> : null}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={{ paddingHorizontal: S.pad, gap: 8, paddingBottom: 12 }}
      >
        <View style={{ flexDirection: 'row', backgroundColor: t.surface2, borderRadius: 16, padding: 2, gap: 2 }}>
          {(
            [
              ['kaynakli', 'Kaynaklı', 'library-outline'],
              ['serbest', 'Serbest', 'chatbubble-ellipses-outline'],
            ] as const
          ).map(([k, l, ic]) => (
            <Chip key={k} label={l} icon={ic} active={mode === k} onPress={() => setMode(k)} />
          ))}
        </View>
        <Chip label={shortModel(active)} icon="sparkles" />
        {eng.backend ? <Chip label={eng.backend} icon="flash-outline" /> : null}
        {eng.vision ? <Chip label="Fotoğraf" icon="image-outline" /> : null}
        {eng.lastTps ? <Chip label={`${eng.lastTps.toFixed(1).replace('.', ',')} token/sn`} icon="speedometer-outline" /> : null}
        {ram ? <Chip label={`${(ram / 1024).toFixed(1).replace('.', ',')} GB RAM`} icon="pulse-outline" /> : null}
      </ScrollView>

      {eng.status === 'loading' && (
        <View style={{ paddingHorizontal: S.pad, gap: 8, paddingBottom: 8 }}>
          <ProgressBar value={eng.loadProgress} />
        </View>
      )}

      {eng.status === 'error' ? (
        <View style={{ padding: S.pad }}>
          <Card>
            <Txt v="h2">Model yüklenemedi</Txt>
            <Txt dim>{eng.error}</Txt>
            <Button title="Tekrar dene" icon="refresh" onPress={() => loadModel(modelPath(active), mmprojFor(active))} />
          </Card>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={data}
          keyExtractor={(m) => m.id}
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: S.pad, paddingTop: 6, gap: 12, paddingBottom: 16, flexGrow: 1 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <View style={{ flex: 1, justifyContent: 'flex-end', gap: 14 }}>
              <Txt v="h1">Ne öğrenmek istersin?</Txt>
              <Txt dim>Kısa ve net cevap verir. Tıbbi konularda cevabı Ara sekmesindeki kaynaklardan teyit et.</Txt>
              <View style={{ gap: 10, marginTop: 6 }}>
                {SUGGESTIONS.map((s) => (
                  <Pressable
                    key={s}
                    disabled={eng.status !== 'ready'}
                    onPress={() => {
                      tap();
                      send(s);
                    }}
                    style={({ pressed }) => ({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      padding: 16,
                      borderRadius: 20,
                      backgroundColor: t.surface,
                      borderWidth: 1,
                      borderColor: t.border,
                      opacity: eng.status === 'ready' ? 1 : 0.5,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    })}
                  >
                    <Ionicons name="return-down-forward-outline" size={20} color={t.primary} />
                    <Txt v="bodyStrong" style={{ flex: 1 }}>
                      {s}
                    </Txt>
                  </Pressable>
                ))}
              </View>
            </View>
          }
          renderItem={({ item }) =>
            item.role === 'user' ? (
              <View
                style={{
                  alignSelf: 'flex-end',
                  maxWidth: '86%',
                  backgroundColor: t.container,
                  paddingHorizontal: 18,
                  paddingVertical: 13,
                  borderRadius: 24,
                  borderBottomRightRadius: 8,
                  gap: 10,
                }}
              >
                {item.image ? (
                  <Image
                    source={{ uri: 'file://' + item.image }}
                    style={{ width: 220, height: 220, borderRadius: 16, backgroundColor: t.surface3 }}
                    resizeMode="cover"
                    accessibilityLabel="Gönderilen fotoğraf"
                  />
                ) : null}
                <Txt selectable color={t.onContainer} style={{ fontFamily: F.medium }}>
                  {item.content}
                </Txt>
              </View>
            ) : (
              <View
                style={{
                  alignSelf: 'flex-start',
                  maxWidth: '92%',
                  backgroundColor: t.surface,
                  borderWidth: 1,
                  borderColor: t.border,
                  paddingHorizontal: 18,
                  paddingVertical: 14,
                  borderRadius: 24,
                  borderBottomLeftRadius: 8,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="sparkles" size={14} color={t.primary} />
                  <Txt v="label" color={t.primary}>
                    Sığınak
                  </Txt>
                </View>
                <Markdown text={item.content} />
                {item.sources?.length ? (
                  <View style={{ gap: 8, marginTop: 4 }}>
                    <Txt v="label" dim>
                      Kaynaklar
                    </Txt>
                    {item.sources.map((s) => (
                      <Pressable
                        key={s.n + s.path}
                        onPress={() => {
                          tap();
                          router.push({ pathname: '/makale', params: { a: s.archiveId, p: s.path, t: s.title } });
                        }}
                        style={({ pressed }) => ({
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 10,
                          padding: 12,
                          borderRadius: 16,
                          backgroundColor: pressed ? t.surface3 : t.surface2,
                        })}
                      >
                        <View
                          style={{
                            minWidth: 28,
                            height: 28,
                            borderRadius: 9,
                            backgroundColor: t.primarySoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Txt v="label" color={t.primary}>
                            {s.n}
                          </Txt>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Txt v="bodyStrong" numberOfLines={1}>
                            {s.title}
                          </Txt>
                          <Txt v="small" dim>
                            {s.archive}
                          </Txt>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={t.textDim} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            )
          }
        />
      )}

      {pending ? (
        <View
          style={{
            alignSelf: 'flex-start',
            marginLeft: 18,
            marginBottom: 8,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            backgroundColor: t.surface2,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: t.borderStrong,
            padding: 8,
            paddingRight: 12,
          }}
        >
          <Image source={{ uri: 'file://' + pending }} style={{ width: 64, height: 64, borderRadius: 12 }} />
          <Txt v="small" dim>
            Fotoğraf eklendi
          </Txt>
          <Pressable hitSlop={12} accessibilityLabel="Fotoğrafı kaldır" onPress={() => setPending(null)}>
            <Ionicons name="close-circle" size={26} color={t.textDim} />
          </Pressable>
        </View>
      ) : null}

      <View
        style={{
          marginHorizontal: 14,
          marginBottom: bottomSpace + 6,
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 10,
          backgroundColor: t.surface2,
          borderRadius: 32,
          borderWidth: 1,
          borderColor: t.borderStrong,
          padding: 8,
          paddingLeft: eng.vision ? 8 : 20,
          elevation: 12,
          shadowColor: '#000',
          shadowOpacity: 0.45,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
        }}
      >
        {eng.vision && !generating ? (
          <IconButton icon="camera-outline" label="Fotoğraf ekle" onPress={attach} />
        ) : null}
        <TextInput
          style={{
            flex: 1,
            minHeight: 52,
            maxHeight: 150,
            color: t.text,
            fontFamily: F.regular,
            fontSize: S.font,
            paddingVertical: 14,
          }}
          value={input}
          onChangeText={setInput}
          placeholder={eng.status === 'ready' || generating ? 'Sorunu yaz…' : 'Model hazırlanıyor…'}
          placeholderTextColor={t.textFaint}
          cursorColor={t.primary}
          selectionColor={t.primarySoft}
          multiline
          editable={!generating}
        />
        {generating ? (
          <IconButton icon="stop" tone="danger" label="Durdur" onPress={stopGeneration} />
        ) : (
          <View style={{ opacity: eng.status === 'ready' && (input.trim() || pending) ? 1 : 0.4 }}>
            <IconButton icon="arrow-up" tone="primary" label="Gönder" onPress={() => send()} />
          </View>
        )}
      </View>
    </Screen>
  );
}
