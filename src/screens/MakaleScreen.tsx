import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { IconButton, Txt } from '../components/ui';
import { Markdown } from '../components/Markdown';
import { useTheme } from '../theme';
import { archiveById, articleUrl, shortTitle } from '../zim/library';
import Zim from '../../modules/zim';
import { chat, isBatteryMode, stopGeneration, useEngine } from '../llm/engine';

const SUMMARY_PROMPT =
  'Sen bir çevirmen ve özetleyicisin. Aşağıdaki makaleyi, makale İngilizce olsa bile, TÜRKÇE olarak ' +
  'kısa maddeler halinde özetle. Önce bir cümlelik ana fikir, sonra en önemli 5-8 madde. ' +
  'Pratik bilgi (ne yapılmalı, belirtiler, dozlar, uyarılar) varsa öne çıkar. Metinde olmayan bilgi ekleme.';

// react-native-webview'in sınıf tipi React 19.3 tipleriyle uyuşmuyor (çalışma zamanı sorunsuz).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WV = WebView as unknown as React.ComponentType<any>;
type WebRef = { goBack: () => void };

/** ZIM makalesi: yerel sunucudan WebView ile; ZIM içi linkler ve resimler çalışır, dış linkler engellenir. */
export default function MakaleScreen() {
  const { t } = useTheme();
  const router = useRouter();
  const ins = useSafeAreaInsets();
  const { a, p, t: title } = useLocalSearchParams<{ a: string; p: string; t?: string }>();
  const web = useRef<WebRef>(null);
  const [loading, setLoading] = useState(true);
  const [canBack, setCanBack] = useState(false);
  const [pageTitle, setPageTitle] = useState(title ?? '');
  const url = useMemo(() => articleUrl(a, p), [a, p]);
  // http://127.0.0.1:PORT/ANAHTAR/ — bunun dışındaki adreslere gidilmez
  const base = url.split('/').slice(0, 4).join('/') + '/';
  const eng = useEngine();
  const [curPath, setCurPath] = useState(p);
  const [summary, setSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);

  /** Açık sayfayı (link ile gezilmişse o sayfayı) Türkçe özetletir. */
  const summarize = async () => {
    if (summarizing) return;
    if (eng.status !== 'ready') {
      setSummary(
        eng.status === 'loading'
          ? 'Model yükleniyor, birkaç saniye sonra tekrar dene.'
          : 'Önce Sor sekmesinde modeli yükle (Ayarlar → model).',
      );
      return;
    }
    setSummarizing(true);
    setSummary('');
    try {
      const art = await Zim.getArticleText(a, curPath, isBatteryMode() ? 2500 : 7000);
      const out = await chat(
        [{ role: 'user', content: `Başlık: ${art.title}\n\n${art.text}` }],
        (s) => setSummary(s),
        { system: SUMMARY_PROMPT, maxTokens: 600, temperature: 0.3 },
      );
      setSummary(out);
    } catch (e) {
      setSummary('Özetlenemedi: ' + String(e).replace(/^Error: /, ''));
    } finally {
      setSummarizing(false);
    }
  };

  // Koyu okuma: temanın renkleriyle; resimler olduğu gibi kalır.
  const css = `
    html,body{background:${t.bg}!important;color:${t.text}!important;}
    body{font-size:18px!important;line-height:1.6!important;padding:0 6px 40px!important;}
    a{color:${t.primary}!important;}
    #content,.mw-body,.content,main,article,div,section,td,th,table,p,li,span{background-color:transparent!important;color:inherit!important;border-color:${t.border}!important;}
    h1,h2,h3,h4{color:${t.text}!important;border-color:${t.border}!important;}
    .infobox,table.wikitable,.navbox,.thumbinner,blockquote,pre,code{background:${t.surface}!important;}
    img{background:#fff;border-radius:6px;}
  `.replace(/\n/g, ' ');
  const inject = `(function(){var s=document.createElement('style');s.innerHTML=${JSON.stringify(
    css,
  )};document.documentElement.appendChild(s);})();true;`;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View
        style={{
          paddingTop: ins.top + 8,
          paddingHorizontal: 12,
          paddingBottom: 10,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          backgroundColor: t.surface,
          borderBottomWidth: 1,
          borderBottomColor: t.border,
        }}
      >
        <IconButton
          icon="arrow-back"
          label="Geri"
          size={48}
          onPress={() => (canBack ? web.current?.goBack() : router.back())}
        />
        <View style={{ flex: 1 }}>
          <Txt v="h2" numberOfLines={1}>
            {pageTitle}
          </Txt>
          <Txt v="small" dim numberOfLines={1}>
            {shortTitle(archiveById(a))}
          </Txt>
        </View>
        <IconButton icon="sparkles" label="Türkçe anlat" tone="primary" size={48} onPress={summarize} />
        <IconButton icon="close" label="Kapat" size={48} onPress={() => router.back()} />
      </View>
      <WV
        ref={web}
        source={{ uri: url }}
        style={{ flex: 1, backgroundColor: t.bg }}
        originWhitelist={['http://127.0.0.1*']}
        injectedJavaScriptBeforeContentLoaded={inject}
        onShouldStartLoadWithRequest={(r: { url: string }) => r.url.startsWith(base)}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => setLoading(false)}
        onNavigationStateChange={(n: { canGoBack: boolean; title?: string; url?: string }) => {
          setCanBack(n.canGoBack);
          // Link ile başka makaleye geçildiyse özet için yolu güncelle: base/<arşivId>/<yol>
          if (n.url?.startsWith(base)) {
            const rest = n.url.slice(base.length);
            const slash = rest.indexOf('/');
            if (slash > 0) setCurPath(decodeURIComponent(rest.slice(slash + 1).split('#')[0].split('?')[0]));
          }
          if (n.title && !n.title.startsWith('http')) setPageTitle(n.title);
        }}
        setSupportMultipleWindows={false}
        javaScriptEnabled
        domStorageEnabled={false}
        allowFileAccess={false}
      />
      {summary !== null && (
        <View
          style={{
            position: 'absolute',
            left: 10,
            right: 10,
            bottom: ins.bottom + 10,
            maxHeight: '58%',
            backgroundColor: t.surface2,
            borderRadius: 28,
            borderWidth: 1,
            borderColor: t.borderStrong,
            padding: 18,
            gap: 10,
            elevation: 16,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="sparkles" size={18} color={t.primary} />
            <Txt v="h2" style={{ flex: 1 }}>
              Türkçe özet
            </Txt>
            {summarizing ? (
              <Pressable hitSlop={10} onPress={stopGeneration} accessibilityLabel="Durdur">
                <Ionicons name="stop-circle" size={28} color={t.danger} />
              </Pressable>
            ) : (
              <Pressable hitSlop={10} onPress={() => setSummary(null)} accessibilityLabel="Özeti kapat">
                <Ionicons name="close-circle" size={28} color={t.textDim} />
              </Pressable>
            )}
          </View>
          <ScrollView>
            {summary ? <Markdown text={summary} /> : <Txt dim>Makale okunuyor…</Txt>}
            <Txt v="small" faint style={{ marginTop: 10 }}>
              Yapay zekâ özeti; kritik bilgiyi makaleden teyit et.
            </Txt>
          </ScrollView>
        </View>
      )}
      {loading && (
        <View style={{ position: 'absolute', top: ins.top + 90, left: 0, right: 0, alignItems: 'center' }}>
          <ActivityIndicator color={t.primary} size="large" />
        </View>
      )}
    </View>
  );
}
