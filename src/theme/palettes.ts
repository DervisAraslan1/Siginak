// Kullanıcının seçtiği dört palet. Her palet 6 renk: [zemin, yüzey, koyu vurgu, vurgu, açık ton, nötr].
// Arayüz tokenları bu altı renkten türetilir; SOS/tehlike kırmızısı tüm temalarda ortaktır.

export type ThemeId = 'ametist' | 'toprak' | 'orman' | 'gunbatimi';

type Raw = {
  id: ThemeId;
  name: string;
  c: [string, string, string, string, string, string];
  primary: string;
  onPrimary: string;
  container: string;
  onContainer: string;
  secondary: string;
  glow: string;
};

const RAW: Raw[] = [
  {
    id: 'ametist',
    name: 'Ametist',
    c: ['#0E0B1D', '#2A1E4D', '#5A3B8C', '#8B7CC7', '#C9C2E3', '#3A3A52'],
    primary: '#8B7CC7',
    onPrimary: '#0E0B1D',
    container: '#5A3B8C',
    onContainer: '#F3F0FB',
    secondary: '#C9C2E3',
    glow: '#7B5CE0',
  },
  {
    id: 'toprak',
    name: 'Toprak',
    c: ['#1A120E', '#3A2418', '#6B4A2E', '#A88462', '#D5C4AE', '#4A4A46'],
    primary: '#C49A6C',
    onPrimary: '#1A120E',
    container: '#6B4A2E',
    onContainer: '#F7EFE5',
    secondary: '#D5C4AE',
    glow: '#E08A4A',
  },
  {
    id: 'orman',
    name: 'Orman',
    c: ['#0F1F17', '#1E3A2E', '#3E5A3F', '#6B7F67', '#C7CBB8', '#3D4337'],
    primary: '#9DB58F', // #6B7F67 koyu zeminde zayıf kaldığı için aynı tonun açığı
    onPrimary: '#0F1F17',
    container: '#3E5A3F',
    onContainer: '#EEF2E7',
    secondary: '#C7CBB8',
    glow: '#B8D85A',
  },
  {
    id: 'gunbatimi',
    name: 'Gün Batımı',
    c: ['#1A1A1F', '#2D2B55', '#6A5ACD', '#A678B9', '#F0D9B5', '#F4A62A'],
    primary: '#F4A62A',
    onPrimary: '#1A1A1F',
    container: '#6A5ACD',
    onContainer: '#FFFFFF',
    secondary: '#F0D9B5',
    glow: '#8A5CF0',
  },
];

function hex(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex([r, g, b]: number[]) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
/** a ile b arasında t oranında karışım (t=0 → a). */
export function mix(a: string, b: string, t: number) {
  const A = hex(a);
  const B = hex(b);
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
}
export function alpha(h: string, a: number) {
  const [r, g, b] = hex(h);
  return `rgba(${r},${g},${b},${a})`;
}

export type Tokens = ReturnType<typeof build>;

function build(r: Raw) {
  const [c0, c1, , , c4, c5] = r.c;
  return {
    id: r.id,
    name: r.name,
    swatch: r.c,
    bg: c0,
    glow: r.glow,
    surface: mix(c0, c1, 0.42),
    surface2: mix(c0, c1, 0.75),
    surface3: c1,
    border: alpha(c4, 0.1),
    borderStrong: alpha(c4, 0.2),
    text: mix('#FFFFFF', c4, 0.1),
    // 6. renk her palette nötr değil (Gün Batımı'nda turuncu) → ikincil metin açık tondan soldurulur
    textDim: mix(mix(c4, '#FFFFFF', 0.15), c0, 0.3),
    textFaint: mix(c4, c0, 0.5),
    primary: r.primary,
    onPrimary: r.onPrimary,
    primarySoft: alpha(r.primary, 0.16),
    container: r.container,
    onContainer: r.onContainer,
    secondary: r.secondary,
    neutral: c5,
    danger: '#FF5A5F',
    dangerSoft: alpha('#FF5A5F', 0.16),
    onDanger: '#FFFFFF',
    warn: '#FFC548',
    ok: '#5BE49B',
  };
}

export const THEMES: Record<ThemeId, Tokens> = Object.fromEntries(RAW.map((r) => [r.id, build(r)])) as Record<
  ThemeId,
  Tokens
>;
export const THEME_LIST = RAW.map((r) => THEMES[r.id]);
export const DEFAULT_THEME: ThemeId = 'ametist';
