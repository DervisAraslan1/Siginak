import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { getSetting, setSetting } from '../db/db';
import { DEFAULT_THEME, THEMES, type ThemeId, type Tokens } from './palettes';

export { THEME_LIST, THEMES, alpha, mix, type ThemeId, type Tokens } from './palettes';

/** Inter ağırlıkları (Android'de fontWeight yerine aile adı kullanılır). */
export const F = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  black: 'Inter_800ExtraBold',
};

/** Ölçüler: büyük dokunma alanları, geniş boşluklar. */
export const S = {
  pad: 20,
  gap: 14,
  radius: 24,
  radiusSm: 16,
  touch: 60,
  font: 17,
  fontSmall: 14.5,
  fontBig: 22,
  title: 38,
};

type Ctx = { t: Tokens; setTheme: (id: ThemeId) => void };
const ThemeCtx = createContext<Ctx>({ t: THEMES[DEFAULT_THEME], setTheme: () => {} });

function initial(): ThemeId {
  const v = getSetting('theme') as ThemeId | null;
  return v && THEMES[v] ? v : DEFAULT_THEME;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<ThemeId>(initial);
  const value = useMemo<Ctx>(
    () => ({
      t: THEMES[id],
      setTheme: (n) => {
        setSetting('theme', n);
        setId(n);
      },
    }),
    [id],
  );
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);

/** Temaya bağlı stil fabrikası; tema değişince yeniden hesaplanır. */
export function useStyles<T extends object>(factory: (t: Tokens) => T): T {
  const { t } = useTheme();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return useMemo(() => StyleSheet.create(factory(t) as any) as T, [t, factory]);
}
