import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { F, useTheme } from '../theme';
import { tap, type IconName } from './ui';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['chatbubbles-outline', 'chatbubbles'],
  ara: ['search-outline', 'search'],
  harita: ['map-outline', 'map'],
  acil: ['medkit-outline', 'medkit'],
  ayarlar: ['settings-outline', 'settings'],
};

type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string } }>;
  /** expo-router (SDK 58) sekme çubuğuna navigation yerine bunu veriyor. */
  navigateToTab: (routeKey: string) => void;
};

/** Yüzen hap biçimli sekme çubuğu; etkin sekmede renkli hap ve dolu ikon. */
export function TabBar({ state, descriptors, navigateToTab }: Props) {
  const { t } = useTheme();
  const ins = useSafeAreaInsets();
  const kb = useKeyboardHeight();
  if (kb > 0) return null; // klavye açıkken yazma alanına yer aç
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingTop: 8,
        paddingBottom: ins.bottom + 10,
        paddingHorizontal: 14,
        // Düz zemin şeridi: kayan içerik çubuğun köşelerinden görünmesin
        backgroundColor: t.bg,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: t.surface2,
          borderRadius: 34,
          borderWidth: 1,
          borderColor: t.borderStrong,
          padding: 8,
          shadowColor: '#000',
          shadowOpacity: 0.5,
          shadowRadius: 24,
          shadowOffset: { width: 0, height: 10 },
          elevation: 16,
        }}
      >
        {state.routes.map((r, i) => {
          const focused = state.index === i;
          const [off, on] = ICONS[r.name] ?? ['ellipse-outline', 'ellipse'];
          const label = descriptors[r.key].options.title ?? r.name;
          return (
            <Pressable
              key={r.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              onPress={() => {
                if (!focused) {
                  tap();
                  navigateToTab(r.key);
                }
              }}
              style={{ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 6 }}
            >
              <View
                style={{
                  width: 58,
                  height: 34,
                  borderRadius: 17,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: focused ? t.primarySoft : 'transparent',
                }}
              >
                <Ionicons name={focused ? on : off} size={24} color={focused ? t.primary : t.textDim} />
              </View>
              <Text style={{ fontFamily: focused ? F.bold : F.medium, fontSize: 12.5, color: focused ? t.text : t.textDim }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
