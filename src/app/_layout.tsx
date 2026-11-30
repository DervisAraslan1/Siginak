import { useEffect } from 'react';
import { View } from 'react-native';
import { DarkTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { ThemeProvider, useTheme } from '../theme';
import { restoreArchives } from '../zim/library';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Nav() {
  const { t } = useTheme();
  // Kaynaklı cevap için arşivler uygulama açılırken geri açılır (Ara sekmesini beklemeden)
  useEffect(() => {
    restoreArchives();
  }, []);
  const nav = {
    ...DarkTheme,
    colors: { ...DarkTheme.colors, background: t.bg, card: t.surface, text: t.text, border: t.border, primary: t.primary },
  };
  return (
    <NavThemeProvider value={nav}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg }, animation: 'fade' }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  // Yazı tipleri uygulamanın içinde gömülü; internet gerekmez.
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);
  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: '#000' }} />;
  return (
    <ThemeProvider>
      <Nav />
    </ThemeProvider>
  );
}
