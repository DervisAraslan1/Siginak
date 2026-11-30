import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import * as Location from 'expo-location';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Camera, GeoJSONSource, Layer, Map, NetworkManager, UserLocation } from '@maplibre/maplibre-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, ProgressBar, Txt, tap } from '../components/ui';
import { Screen, TAB_BAR_SPACE } from '../components/Screen';
import { alpha, useTheme } from '../theme';
import {
  addPlace, buildStyle, deletePlace, dirName, distanceBearing, ensureGlyphs, findMapSources, fmtDist,
  getMapFile, importMap, listPlaces, type Place, type PlaceKind,
} from '../maps/offline';

// Harita hiçbir zaman ağa çıkmasın
NetworkManager.setConnected(false);

const KINDS: { k: PlaceKind; label: string; icon: string; color: string }[] = [
  { k: 'toplanma', label: 'Toplanma alanı', icon: 'people', color: '#5BE49B' },
  { k: 'ev', label: 'Ev', icon: 'home', color: '#FFB547' },
  { k: 'su', label: 'Su kaynağı', icon: 'water', color: '#4FB3FF' },
  { k: 'diger', label: 'Diğer', icon: 'location', color: '#B69CFF' },
];
const kindOf = (k: string) => KINDS.find((x) => x.k === k) ?? KINDS[3];

export default function HaritaScreen() {
  const { t } = useTheme();
  const ins = useSafeAreaInsets();
  const [mapPath, setMapPath] = useState<string | null>(getMapFile());
  const [ready, setReady] = useState(false);
  const [copy, setCopy] = useState<number | null>(null);
  const [places, setPlaces] = useState<Place[]>(listPlaces());
  const [pos, setPos] = useState<{ lat: number; lon: number; acc?: number } | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    ensureGlyphs().finally(() => setReady(true));
  }, []);

  // GPS ve pusula (internet gerekmez)
  useEffect(() => {
    const subs: { remove: () => void }[] = [];
    (async () => {
      const p = await Location.requestForegroundPermissionsAsync();
      if (!p.granted) return;
      subs.push(await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 5 }, (l) =>
        setPos({ lat: l.coords.latitude, lon: l.coords.longitude, acc: l.coords.accuracy ?? undefined })));
      subs.push(await Location.watchHeadingAsync((h) => setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading)));
    })().catch(() => {});
    return () => subs.forEach((s) => s.remove());
  }, []);

  const style = useMemo(() => (mapPath ? buildStyle(mapPath) : null), [mapPath]);
  const geo = useMemo(() => ({
    type: 'FeatureCollection' as const,
    features: places.map((p) => ({
      type: 'Feature' as const, id: p.id,
      properties: { name: p.name, color: kindOf(p.kind).color },
      geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] },
    })),
  }), [places]);

  const save = (lat: number, lon: number) =>
    Alert.alert('Nokta kaydet', 'Bu konum ne?', [
      ...KINDS.slice(0, 3).map((k) => ({
        text: k.label,
        onPress: () => {
          const n = places.filter((p) => p.kind === k.k).length + 1;
          addPlace(`${k.label}${n > 1 ? ' ' + n : ''}`, k.k, lat, lon);
          setPlaces(listPlaces());
        },
      })),
      { text: 'Vazgeç', style: 'cancel' as const },
    ]);

  const doImport = async () => {
    const src = findMapSources()[0];
    if (!src) {
      Alert.alert('Harita dosyası yok', 'OFFLINE/maps klasörüne bir .pmtiles dosyası koy (Ayarlar’dan flash’ı seç).');
      return;
    }
    setCopy(0);
    try {
      await importMap(src.path, src.name, setCopy);
      setMapPath(getMapFile());
    } catch (e) {
      Alert.alert('Kopyalanamadı', String(e).replace(/^Error: /, ''));
    } finally {
      setCopy(null);
    }
  };

  if (!mapPath || !style) {
    return (
      <Screen title="Harita" subtitle="Çevrimdışı · Türkiye">
        <Card style={{ gap: 14, paddingVertical: 24 }}>
          <Ionicons name="map-outline" size={34} color={t.primary} />
          <Txt v="h1">Harita dosyası yok</Txt>
          <Txt dim>Türkiye haritası (.pmtiles, ~900 MB) telefona kopyalanır; sonra internetsiz çalışır.</Txt>
          {copy !== null ? (
            <>
              <ProgressBar value={copy} />
              <Txt v="small" dim>%{Math.round(copy * 100)}</Txt>
            </>
          ) : (
            <Button title="Haritayı kopyala" icon="download-outline" onPress={doImport} />
          )}
        </Card>
      </Screen>
    );
  }

  const sel = places.find((p) => p.id === selected);
  const info = sel && pos ? distanceBearing(pos.lat, pos.lon, sel.lat, sel.lon) : null;
  const arrow = info && heading !== null ? (info.bearing - heading + 360) % 360 : null;

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {ready && (
        <Map
          style={{ flex: 1 }}
          mapStyle={style as never}
          logo={false}
          attribution={false}
          compass
          onLongPress={(e) => {
            const c = (e.nativeEvent as unknown as { lngLat?: [number, number] }).lngLat;
            if (c) save(c[1], c[0]);
          }}
        >
          <Camera initialViewState={{ center: pos ? [pos.lon, pos.lat] : [35.2, 39.0], zoom: pos ? 13 : 5 }} />
          <UserLocation />
          <GeoJSONSource id="places" data={geo}>
            <Layer id="places-dot" type="circle" paint={{ 'circle-radius': 9, 'circle-color': ['get', 'color'], 'circle-stroke-width': 3, 'circle-stroke-color': '#0E0B1D' }} />
            <Layer id="places-label" type="symbol"
              layout={{ 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': 14, 'text-offset': [0, 1.4] }}
              paint={{ 'text-color': '#FFFFFF', 'text-halo-color': '#0E0B1D', 'text-halo-width': 2 }} />
          </GeoJSONSource>
        </Map>
      )}

      <View style={{ position: 'absolute', top: ins.top + 12, left: 14, right: 14, flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1, backgroundColor: alpha(t.surface2, 0.94), borderRadius: 20, padding: 12, borderWidth: 1, borderColor: t.borderStrong }}>
          <Txt v="bodyStrong">Harita · çevrimdışı</Txt>
          <Txt v="small" dim>{pos ? `GPS ±${Math.round(pos.acc ?? 0)} m` : 'Konum bekleniyor…'} · Uzun bas: nokta kaydet</Txt>
        </View>
        <Pressable
          accessibilityLabel="Konumumu kaydet"
          onPress={() => {
            tap();
            if (pos) save(pos.lat, pos.lon);
            else Alert.alert('Konum yok', 'GPS sinyali bekleniyor. Açık havada daha hızlı bulunur.');
          }}
          style={{ width: 62, borderRadius: 20, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="add" size={30} color={t.onPrimary} />
        </Pressable>
      </View>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: TAB_BAR_SPACE + ins.bottom, paddingHorizontal: 14, gap: 10 }}>
        {sel && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: alpha(kindOf(sel.kind).color, 0.18), alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="navigate" size={34} color={kindOf(sel.kind).color} style={{ transform: [{ rotate: `${(arrow ?? info?.bearing ?? 0) - 45}deg` }] }} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="h2">{sel.name}</Txt>
              <Txt dim>{info ? `${fmtDist(info.dist)} · ${dirName(info.bearing)} (${Math.round(info.bearing)}°)` : 'Konum bekleniyor…'}</Txt>
            </View>
            <Pressable hitSlop={10} onPress={() => setSelected(null)} accessibilityLabel="Kapat">
              <Ionicons name="close-circle" size={28} color={t.textDim} />
            </Pressable>
          </Card>
        )}
        {places.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>
            {places.map((p) => {
              const k = kindOf(p.kind);
              const d = pos ? distanceBearing(pos.lat, pos.lon, p.lat, p.lon).dist : null;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => { tap(); setSelected(p.id); }}
                  onLongPress={() => Alert.alert('Nokta silinsin mi?', p.name, [
                    { text: 'Vazgeç', style: 'cancel' },
                    { text: 'Sil', style: 'destructive', onPress: () => { deletePlace(p.id); setPlaces(listPlaces()); if (selected === p.id) setSelected(null); } },
                  ])}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 52, borderRadius: 26, backgroundColor: alpha(t.surface2, 0.95), borderWidth: 1, borderColor: selected === p.id ? k.color : t.borderStrong }}
                >
                  <Ionicons name={k.icon as never} size={18} color={k.color} />
                  <Txt v="bodyStrong">{p.name}</Txt>
                  {d !== null ? <Txt v="small" dim>{fmtDist(d)}</Txt> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>
    </View>
  );
}
