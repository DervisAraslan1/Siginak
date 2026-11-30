import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';

/**
 * Sohbete fotoğraf ekleme (Qwen3.5 görüntü desteği). Fotoğraf en uzun kenarı 1024 px olacak şekilde
 * küçültülür (görüntü belirteci ve süre azalır), uygulamanın images/ klasörüne kaydedilir ve
 * sohbet geçmişinde kalır. İnternet gerekmez.
 */

const MAX_SIDE = 1024;

function imagesDir() {
  const d = new Directory(Paths.document, 'images');
  if (!d.exists) d.create();
  return d;
}

/** Kamera ya da galeriden fotoğraf alır; yerel dosya yolunu (file:// olmadan) döndürür, iptalde null. */
export async function pickImage(source: 'camera' | 'library'): Promise<string | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Kamera izni verilmedi. Ayarlar’dan Sığınak’a kamera izni ver.');
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: false };
  const res =
    source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  const w = a.width || MAX_SIDE;
  const h = a.height || MAX_SIDE;
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const resized = await manipulateAsync(a.uri, scale < 1 ? [{ resize: { width: Math.round(w * scale) } }] : [], {
    compress: 0.82,
    format: SaveFormat.JPEG,
  });
  const dest = new File(imagesDir(), `img_${Date.now()}.jpg`);
  new File(resized.uri).move(dest);
  return decodeURIComponent(dest.uri.replace(/^file:\/\//, ''));
}
