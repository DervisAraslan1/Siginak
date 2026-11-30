import { type ReactNode } from 'react';
import { ScrollView, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { S, useTheme } from '../theme';
import { Txt } from './ui';

/** Paletteki görsellerdeki gibi üstten gelen yumuşak renk ışıması. */
export function Glow({ height = 460 }: { height?: number }) {
  const { t } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="g" cx="50%" cy="0%" rx="75%" ry="100%" fx="50%" fy="0%">
            <Stop offset="0" stopColor={t.glow} stopOpacity={0.42} />
            <Stop offset="0.45" stopColor={t.glow} stopOpacity={0.12} />
            <Stop offset="1" stopColor={t.glow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={width / 2} cy={0} rx={width * 0.95} ry={height} fill="url(#g)" />
      </Svg>
    </View>
  );
}

/** Tab bar yüksekliği + alt güvenli alan; içerik bunun üstünde biter. */
export const TAB_BAR_SPACE = 104;

type Props = {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  /** false ise kaydırma kapalı (sohbet gibi kendi listesi olan ekranlar). */
  scroll?: boolean;
  contentStyle?: ViewStyle;
};

/** One UI tarzı: büyük başlık üstte, içerik başparmağa yakın aşağıda. */
export function Screen({ title, subtitle, right, children, scroll = true, contentStyle }: Props) {
  const { t } = useTheme();
  const ins = useSafeAreaInsets();
  const header = (
    <View
      style={{
        paddingTop: ins.top + 28,
        paddingHorizontal: S.pad + 4,
        paddingBottom: 18,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 12,
      }}
    >
      <View style={{ flex: 1, gap: 4 }}>
        {subtitle ? (
          <Txt v="small" dim numberOfLines={1}>
            {subtitle}
          </Txt>
        ) : null}
        <Txt v="title" numberOfLines={1}>
          {title}
        </Txt>
      </View>
      {right}
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Glow />
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + ins.bottom + 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {header}
          <View style={[{ paddingHorizontal: S.pad, gap: 22 }, contentStyle]}>{children}</View>
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          {header}
          <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
        </View>
      )}
    </View>
  );
}
