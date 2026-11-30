import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card, Txt } from '../components/ui';
import { Screen } from '../components/Screen';
import { useTheme } from '../theme';

export default function AraScreen() {
  const { t } = useTheme();
  return (
    <Screen title="Ara" subtitle="Çevrimdışı kütüphane">
      <Card style={{ gap: 14, paddingVertical: 28 }}>
        <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: t.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="library-outline" size={30} color={t.primary} />
        </View>
        <Txt v="h1">Yakında</Txt>
        <Txt dim>Wikipedia, WikiMed ve iFixit’te internetsiz arama Faz 2’de geliyor.</Txt>
      </Card>
    </Screen>
  );
}
