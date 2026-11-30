import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** Klavye yüksekliği (px). Edge-to-edge modda Android pencereyi küçültmediği için elle boşluk bırakırız. */
export function useKeyboardHeight() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const s = Keyboard.addListener(showEvt, (e) => setH(e.endCoordinates.height));
    const d = Keyboard.addListener(hideEvt, () => setH(0));
    return () => {
      s.remove();
      d.remove();
    };
  }, []);
  return h;
}
