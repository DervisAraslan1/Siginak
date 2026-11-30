import { Text, View } from 'react-native';
import { F, S, useTheme } from '../theme';

/**
 * Model cevapları için hafif Markdown: başlık (#), madde (-, *, •), numaralı liste, **kalın**,
 * `kod`. Ek paket yok; akış sırasında yarım kalan işaretler sorun çıkarmaz.
 */

function Inline({ text, color }: { text: string; color: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') && p.endsWith('**') && p.length > 4 ? (
          <Text key={i} style={{ fontFamily: F.bold, color }}>
            {p.slice(2, -2)}
          </Text>
        ) : p.startsWith('`') && p.endsWith('`') && p.length > 2 ? (
          <Text key={i} style={{ fontFamily: F.semibold, color }}>
            {p.slice(1, -1)}
          </Text>
        ) : (
          <Text key={i}>{p.replace(/\*\*/g, '')}</Text>
        ),
      )}
    </>
  );
}

export function Markdown({ text, color }: { text: string; color?: string }) {
  const { t } = useTheme();
  const ink = color ?? t.text;
  const lines = text.replace(/\r/g, '').split('\n');
  const base = { fontFamily: F.regular, fontSize: S.font, lineHeight: 26, color: ink } as const;
  const out: React.ReactNode[] = [];
  lines.forEach((raw, i) => {
    const line = raw.trimEnd();
    if (!line.trim()) {
      out.push(<View key={i} style={{ height: 8 }} />);
      return;
    }
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) {
      out.push(
        <Text key={i} selectable style={{ ...base, fontFamily: F.bold, fontSize: 19, marginTop: 4 }}>
          <Inline text={h[1]} color={ink} />
        </Text>,
      );
      return;
    }
    const b = line.match(/^\s*(?:[-*•])\s+(.*)$/);
    const n = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
    if (b || n) {
      const indent = (line.match(/^\s*/)?.[0].length ?? 0) >= 2 ? 18 : 0;
      out.push(
        <View key={i} style={{ flexDirection: 'row', gap: 8, paddingLeft: indent, marginVertical: 1 }}>
          <Text style={{ ...base, color: t.primary, fontFamily: F.bold, minWidth: n ? 22 : 12 }}>
            {n ? `${n[1]}.` : '•'}
          </Text>
          <Text selectable style={{ ...base, flex: 1 }}>
            <Inline text={(b ? b[1] : n?.[2]) ?? ''} color={ink} />
          </Text>
        </View>,
      );
      return;
    }
    out.push(
      <Text key={i} selectable style={base}>
        <Inline text={line} color={ink} />
      </Text>,
    );
  });
  return <View style={{ gap: 2 }}>{out}</View>;
}
