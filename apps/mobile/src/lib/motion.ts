import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform } from 'react-native';

/** Short, calm timings. Nothing here may slow down Help now: feedback runs alongside the action, never before it. */
export const MOTION = { press: 90, release: 160, enter: 200, pressScale: 0.97 } as const;

const nativeDriver = Platform.OS !== 'web';

/** True when the phone's "Reduce Motion" setting is on. Movement is then replaced by a plain change. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => alive && setReduced(!!v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => setReduced(!!v));
    return () => {
      alive = false;
      sub?.remove?.();
    };
  }, []);
  return reduced;
}

/** A light tap on the phone. Does nothing on the web or if the phone can't vibrate. */
export function tapHaptic(kind: 'light' | 'select' = 'light') {
  if (Platform.OS === 'web') return;
  const p = kind === 'select' ? Haptics.selectionAsync() : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  p.catch(() => {});
}

/**
 * Press feedback: the control dips slightly while held and springs back on release.
 * Returns handlers to spread on a Pressable, plus the animated scale for its style.
 */
export function usePressScale(haptic: 'light' | 'select' | false = 'light') {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);
  const onPressIn = () => {
    setPressed(true);
    if (haptic) tapHaptic(haptic);
    if (reduced) return;
    Animated.timing(scale, { toValue: MOTION.pressScale, duration: MOTION.press, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }).start();
  };
  const onPressOut = () => {
    setPressed(false);
    if (reduced) return;
    Animated.spring(scale, { toValue: 1, speed: 40, bounciness: 6, useNativeDriver: nativeDriver }).start();
  };
  return { pressed, scale, onPressIn, onPressOut };
}

/** A page eases in: a quick fade with a small rise. With Reduce Motion it just appears. */
export function useEnter() {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: MOTION.enter, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start();
  }, [progress]);
  if (reduced) return {};
  return {
    opacity: progress,
    transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
  };
}
