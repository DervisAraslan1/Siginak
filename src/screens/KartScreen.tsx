import { ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { IconButton, Txt, type IconName } from '../components/ui';
import { F, S, alpha, useTheme } from '../theme';
import { CATEGORIES, cardById } from '../emergency/cards';

/** Acil kartı: büyük yazı, tek elle kaydırılabilir, numaralı adımlar, altta kaynak. */
export default function KartScreen() {
  const { t } = useTheme();
  const router = useRouter();
  const ins = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const card = cardById(id);
  const cat = CATEGORIES.find((c) => c.id === card?.cat);
  const tint = cat?.tint ?? t.primary;
  if (!card) return null;
  let n = 0;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: ins.top + 12, paddingBottom: ins.bottom + 120, paddingHorizontal: S.pad, gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: alpha(tint, 0.18), alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={card.icon as IconName} size={30} color={tint} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt v="label" color={tint}>{cat?.title}</Txt>
            <Txt v="h1">{card.title}</Txt>
          </View>
        </View>
        {card.first ? (
          <View style={{ backgroundColor: alpha(t.danger, 0.14), borderColor: alpha(t.danger, 0.5), borderWidth: 1.5, borderRadius: 22, padding: 18 }}>
            <Txt v="label" color={t.danger}>ÖNCE</Txt>
            <Txt style={{ fontFamily: F.bold, fontSize: 21, lineHeight: 30, marginTop: 4 }}>{card.first}</Txt>
          </View>
        ) : null}
        {card.sections.map((s, si) => (
          <View key={si} style={{ backgroundColor: t.surface, borderRadius: 22, padding: 18, gap: 14, borderWidth: 1, borderColor: s.warn ? alpha(t.warn, 0.55) : t.border }}>
            {s.h ? <Txt v="h2" color={s.warn ? t.warn : t.text}>{s.h}</Txt> : null}
            {s.items.map((it, ii) => {
              n++;
              return (
                <View key={ii} style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: alpha(tint, 0.16), alignItems: 'center', justifyContent: 'center' }}>
                    <Txt v="label" color={tint}>{n}</Txt>
                  </View>
                  <Txt style={{ flex: 1, fontSize: 19, lineHeight: 28 }}>{it}</Txt>
                </View>
              );
            })}
          </View>
        ))}
        <View style={{ gap: 6, paddingHorizontal: 4 }}>
          <Txt v="label" dim>Kaynak</Txt>
          {card.sources.map((s) => (
            <Txt key={s.url} v="small" dim selectable>{s.name}{'\n'}{s.url}</Txt>
          ))}
          <Txt v="small" faint>Bilgilendirme amaçlıdır; ilk yardım eğitiminin yerini tutmaz. Acil durumda 112’yi arayın.</Txt>
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 16, bottom: ins.bottom + 20 }}>
        <IconButton icon="arrow-back" label="Geri" size={64} tone="primary" onPress={() => router.back()} />
      </View>
    </View>
  );
}
