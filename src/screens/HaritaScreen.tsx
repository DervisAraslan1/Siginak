import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card, Txt } from '../components/ui';
import { Screen } from '../components/Screen';
import { useTheme } from '../theme';

export default function HaritaScreen() {
  const { t } = useTheme();
  return (
    <Screen title="Harita" subtitle="Çevrimdışı harita">
      <Card style={{ gap: 14, paddingVertical: 28 }}>
        <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="navigate-outline" size={30} color={t.primary} />
        </View>
        <Txt v="h1">Yakında</Txt>
        <Txt dim>Türkiye haritası, konum ve kayıtlı noktalar Faz 5’te geliyor.</Txt>
      </Card>
    </Screen>
  );
}
