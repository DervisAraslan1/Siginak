import { Tabs } from 'expo-router';
import { TabBar } from '../../components/TabBar';
import { useTheme } from '../../theme';

export default function TabsLayout() {
  const { t } = useTheme();
  return (
    <Tabs
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tabBar={(p) => <TabBar {...(p as any)} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg }, animation: 'shift' }}
    >
      <Tabs.Screen name="index" options={{ title: 'Sor' }} />
      <Tabs.Screen name="ara" options={{ title: 'Ara' }} />
      <Tabs.Screen name="harita" options={{ title: 'Harita' }} />
      <Tabs.Screen name="acil" options={{ title: 'Acil' }} />
      <Tabs.Screen name="ayarlar" options={{ title: 'Ayarlar' }} />
    </Tabs>
  );
}
