import { useEffect, useRef, useState } from 'react';
import { Pressable, View, Vibration } from 'react-native';
import { useRouter } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Txt, tap, type IconName } from '../components/ui';
import { Screen } from '../components/Screen';
import { S, alpha, useTheme } from '../theme';
import { CARDS, CATEGORIES } from '../emergency/cards';
import Storage from '../../modules/storage';

// Mors SOS (··· ––– ···): [açık, kapalı, ...] ms. Nokta 250, çizgi 750, harf arası 750, tekrar arası 1750.
const D = 250;
const SOS = [D, D, D, D, D, 3 * D, 3 * D, D, 3 * D, D, 3 * D, 3 * D, D, D, D, D, D, 7 * D];

export default function AcilScreen() {
  const { t } = useTheme();
  const router = useRouter();
  const [torch, setTorch] = useState(false);
  const [sos, setSos] = useState(false);
  const [flash, setFlash] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopAll = () => {
    if (timer.current) clearTimeout(timer.current);
    Storage.setTorch(false);
    Vibration.cancel();
    setFlash(false);
    deactivateKeepAwake('sos').catch(() => {});
  };
  useEffect(() => () => stopAll(), []);

  const toggleTorch = () => {
    tap();
    if (sos) {
      setSos(false);
      stopAll();
    }
    const next = !torch;
    setTorch(Storage.setTorch(next) ? next : false);
  };

  const toggleSos = () => {
    tap();
    if (sos) {
      setSos(false);
      stopAll();
      return;
    }
    setTorch(false);
    setSos(true);
    activateKeepAwakeAsync('sos').catch(() => {});
    let i = 0;
    const step = () => {
      const on = i % 2 === 0;
      Storage.setTorch(on); // flaş yoksa yalnızca ekran yanıp söner
      setFlash(on);
      if (on) Vibration.vibrate(SOS[i]);
      timer.current = setTimeout(step, SOS[i]);
      i = (i + 1) % SOS.length;
    };
    step();
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen title="Acil" subtitle="İnternetsiz rehber · 112">
        <View style={{ flexDirection: 'row', gap: S.gap }}>
          <BigToggle icon="flashlight" label={torch ? 'Feneri kapat' : 'Fener'} active={torch} tint="#FFE27A" onPress={toggleTorch} />
          <BigToggle icon="radio" label={sos ? 'SOS’u durdur' : 'SOS ışığı'} active={sos} tint={t.danger} onPress={toggleSos} />
        </View>
        {CATEGORIES.map((c) => (
          <View key={c.id} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 }}>
              <Ionicons name={c.icon as IconName} size={16} color={c.tint} />
              <Txt v="label" color={c.tint}>{c.title}</Txt>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {CARDS.filter((k) => k.cat === c.id).map((k) => (
                <Pressable
                  key={k.id}
                  onPress={() => {
                    tap();
                    router.push({ pathname: '/kart', params: { id: k.id } });
                  }}
                  style={({ pressed }) => ({
                    width: '48.5%',
                    minHeight: 104,
                    padding: 16,
                    borderRadius: 22,
                    backgroundColor: t.surface,
                    borderWidth: 1,
                    borderColor: alpha(c.tint, 0.28),
                    justifyContent: 'space-between',
                    gap: 10,
                    transform: [{ scale: pressed ? 0.97 : 1 }],
                  })}
                >
                  <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: alpha(c.tint, 0.16), alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={k.icon as IconName} size={22} color={c.tint} />
                  </View>
                  <Txt v="bodyStrong" numberOfLines={2}>{k.title}</Txt>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
        <Txt v="small" faint style={{ paddingHorizontal: 6 }}>
          Kartlar AFAD, Türk Kızılay ve Sağlık Bakanlığı’nın resmi metinlerinden derlendi; her kartın altında kaynağı var. İlk yardım eğitiminin yerini tutmaz.
        </Txt>
      </Screen>
      {flash && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF' }} />}
    </View>
  );
}

function BigToggle({ icon, label, active, tint, onPress }: { icon: IconName; label: string; active: boolean; tint: string; onPress: () => void }) {
  const { t } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: 120,
        borderRadius: 28,
        backgroundColor: active ? tint : t.surface2,
        borderWidth: 1,
        borderColor: active ? tint : alpha(tint, 0.4),
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <Ionicons name={icon} size={36} color={active ? '#1A1200' : tint} />
      <Txt v="bodyStrong" color={active ? '#1A1200' : t.text}>{label}</Txt>
    </Pressable>
  );
}
