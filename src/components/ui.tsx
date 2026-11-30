import { type ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Ionicons from '@expo/vector-icons/Ionicons';
import { F, S, useStyles, useTheme, type Tokens } from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const tap = () => {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

type TxtVariant = 'title' | 'h1' | 'h2' | 'body' | 'bodyStrong' | 'small' | 'label' | 'mono';

const TXT: Record<TxtVariant, TextStyle> = {
  title: { fontFamily: F.black, fontSize: S.title, letterSpacing: -1, lineHeight: S.title * 1.08 },
  h1: { fontFamily: F.bold, fontSize: 24, letterSpacing: -0.5, lineHeight: 30 },
  h2: { fontFamily: F.semibold, fontSize: 19, letterSpacing: -0.2, lineHeight: 25 },
  body: { fontFamily: F.regular, fontSize: S.font, lineHeight: 26 },
  bodyStrong: { fontFamily: F.semibold, fontSize: S.font, lineHeight: 25 },
  small: { fontFamily: F.medium, fontSize: S.fontSmall, lineHeight: 20 },
  label: { fontFamily: F.semibold, fontSize: 13, letterSpacing: 0.2 },
  mono: { fontFamily: F.medium, fontSize: 13, letterSpacing: 0.3 },
};

export function Txt({
  v = 'body',
  dim,
  faint,
  color,
  style,
  children,
  numberOfLines,
  selectable,
}: {
  v?: TxtVariant;
  dim?: boolean;
  faint?: boolean;
  color?: string;
  style?: TextStyle | TextStyle[];
  children: ReactNode;
  numberOfLines?: number;
  selectable?: boolean;
}) {
  const { t } = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      selectable={selectable}
      style={[TXT[v], { color: color ?? (faint ? t.textFaint : dim ? t.textDim : t.text) }, style]}
    >
      {children}
    </Text>
  );
}

type BtnKind = 'primary' | 'tonal' | 'ghost' | 'danger';

export function Button({
  title,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  busy,
  style,
  size = 'lg',
}: {
  title?: string;
  onPress: () => void;
  kind?: BtnKind;
  icon?: IconName;
  disabled?: boolean;
  busy?: boolean;
  style?: ViewStyle;
  size?: 'lg' | 'md';
}) {
  const { t } = useTheme();
  const pal: Record<BtnKind, { bg: string; fg: string; bd?: string }> = {
    primary: { bg: t.primary, fg: t.onPrimary },
    tonal: { bg: t.surface3, fg: t.text },
    ghost: { bg: 'transparent', fg: t.text, bd: t.borderStrong },
    danger: { bg: t.danger, fg: t.onDanger },
  };
  const p = pal[kind];
  const h = size === 'lg' ? S.touch : 48;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled || busy}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: h,
          borderRadius: h / 2,
          paddingHorizontal: title ? 24 : 0,
          width: title ? undefined : h,
          backgroundColor: p.bg,
          borderWidth: p.bd ? 1 : 0,
          borderColor: p.bd,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          opacity: disabled ? 0.38 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={size === 'lg' ? 22 : 19} color={p.fg} />}
          {title ? (
            <Text style={{ color: p.fg, fontFamily: F.semibold, fontSize: size === 'lg' ? 17 : 15.5 }}>{title}</Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

const cardStyles = (t: Tokens) => ({
  card: {
    backgroundColor: t.surface,
    borderRadius: S.radius,
    padding: S.pad,
    borderWidth: 1,
    borderColor: t.border,
    gap: 12,
  } as ViewStyle,
});

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const st = useStyles(cardStyles);
  return <View style={[st.card, style]}>{children}</View>;
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 }}>
        <Txt v="label" dim>
          {title}
        </Txt>
        {right}
      </View>
      {children}
    </View>
  );
}

export function Chip({
  label,
  active,
  icon,
  onPress,
  tone,
}: {
  label: string;
  active?: boolean;
  icon?: IconName;
  onPress?: () => void;
  tone?: string;
}) {
  const { t } = useTheme();
  const fg = tone ?? (active ? t.primary : t.textDim);
  const body = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        height: 32,
        borderRadius: 16,
        backgroundColor: active ? t.primarySoft : t.surface2,
        borderWidth: 1,
        borderColor: active ? 'transparent' : t.border,
      }}
    >
      {icon && <Ionicons name={icon} size={14} color={fg} />}
      <Text numberOfLines={1} style={{ fontFamily: F.semibold, fontSize: 13, color: fg }}>
        {label}
      </Text>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      hitSlop={8}
      onPress={() => {
        tap();
        onPress();
      }}
    >
      {body}
    </Pressable>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const { t } = useTheme();
  const w = Math.max(0.02, Math.min(1, value)) * 100;
  return (
    <View style={{ height: 10, borderRadius: 5, backgroundColor: t.surface3, overflow: 'hidden' }}>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: t.primary, width: `${w}%` }} />
    </View>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  tone = 'tonal',
  size = 52,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  tone?: 'tonal' | 'primary' | 'danger';
  size?: number;
}) {
  const { t } = useTheme();
  const bg = tone === 'primary' ? t.primary : tone === 'danger' ? t.danger : t.surface3;
  const fg = tone === 'primary' ? t.onPrimary : tone === 'danger' ? t.onDanger : t.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.94 : 1 }],
      })}
    >
      <Ionicons name={icon} size={size * 0.44} color={fg} />
    </Pressable>
  );
}

/** Ayar/liste satırı: solda ikon kutusu, başlık + alt yazı, sağda içerik. */
export function ListRow({
  icon,
  title,
  sub,
  right,
  onPress,
  selected,
}: {
  icon?: IconName;
  title: string;
  sub?: string;
  right?: ReactNode;
  onPress?: () => void;
  selected?: boolean;
}) {
  const { t } = useTheme();
  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        padding: 14,
        minHeight: 76,
        borderRadius: S.radiusSm + 4,
        backgroundColor: selected ? t.primarySoft : t.surface2,
        borderWidth: 1,
        borderColor: selected ? t.primary : 'transparent',
      }}
    >
      {icon && (
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 15,
            backgroundColor: selected ? t.primary : t.surface3,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={icon} size={22} color={selected ? t.onPrimary : t.text} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Txt v="bodyStrong" numberOfLines={2}>
          {title}
        </Txt>
        {sub ? (
          <Txt v="small" dim numberOfLines={2}>
            {sub}
          </Txt>
        ) : null}
      </View>
      {right}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      {content}
    </Pressable>
  );
}
