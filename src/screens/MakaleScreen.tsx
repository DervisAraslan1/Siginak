import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton, Txt } from '../components/ui';
import { useTheme } from '../theme';
import { archiveById, articleUrl, shortTitle } from '../zim/library';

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
        onNavigationStateChange={(n: { canGoBack: boolean; title?: string }) => {
          setCanBack(n.canGoBack);
          if (n.title && !n.title.startsWith('http')) setPageTitle(n.title);
        }}
        setSupportMultipleWindows={false}
        javaScriptEnabled
        domStorageEnabled={false}
        allowFileAccess={false}
      />
      {loading && (
        <View style={{ position: 'absolute', top: ins.top + 90, left: 0, right: 0, alignItems: 'center' }}>
          <ActivityIndicator color={t.primary} size="large" />
        </View>
      )}
    </View>
  );
}
