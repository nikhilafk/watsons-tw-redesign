import { CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond';
import { Outfit_300Light, Outfit_500Medium, Outfit_600SemiBold } from '@expo-google-fonts/outfit';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { BrandSplash } from '@/components/BrandSplash';
import { ToastProvider } from '@/components/chrome';
import { ProductSheetProvider } from '@/components/product/ProductSheet';
import { emitUx } from '@/lib/uxEvents';
import { StoreProvider } from '@/store/store';
import { color } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const theme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: color.canvas, card: color.porcelain, text: color.ink, primary: color.tealInk, border: color.line },
};

function splashDisabledByUrl() {
  try {
    return typeof window !== 'undefined' && !!window.location && new URLSearchParams(window.location.search).get('splash') === '0';
  } catch {
    return false;
  }
}

/** Tells the usability-testing kit which screen is showing (silent when the app is not embedded). */
function UxScreenReporter({ ready }: { ready: boolean }) {
  const pathname = usePathname();
  useEffect(() => {
    if (ready) emitUx('ready');
  }, [ready]);
  useEffect(() => {
    emitUx('screen', { path: pathname });
  }, [pathname]);
  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    // CJK fonts ship as subsets of the glyphs the app uses (tools/subset_fonts.py).
    GenWanMin_Medium: require('@/assets/fonts/GenWanMin-Medium-subset.otf'),
    GenWanMin_SemiBold: require('@/assets/fonts/GenWanMin-SemiBold-subset.otf'),
    NotoSansTC_400Regular: require('@/assets/fonts/NotoSansTC-Regular-subset.ttf'),
    NotoSansTC_500Medium: require('@/assets/fonts/NotoSansTC-Medium-subset.ttf'),
    NotoSansTC_700Bold: require('@/assets/fonts/NotoSansTC-Bold-subset.ttf'),
    CormorantGaramond_500Medium_Italic,
    Outfit_300Light,
    Outfit_500Medium,
    Outfit_600SemiBold,
  });
  const ready = fontsLoaded || !!fontError;
  // Screenshot tooling sets __SKIP_SPLASH__ on web so captures start on the screen itself; the
  // usability-testing kit adds ?splash=0 when it reloads the prototype between tasks.
  const [splashDone, setSplashDone] = useState(() => Boolean((globalThis as { __SKIP_SPLASH__?: boolean }).__SKIP_SPLASH__) || splashDisabledByUrl());

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider value={theme}>
          <StoreProvider>
            <ToastProvider>
              <ProductSheetProvider>
                <StatusBar style="dark" />
                <UxScreenReporter ready={splashDone} />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: color.canvas },
                    animation: 'slide_from_right',
                    gestureEnabled: true,
                    fullScreenGestureEnabled: true,
                  }}>
                  <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
                  <Stack.Screen name="search" options={{ animation: 'fade_from_bottom' }} />
                  <Stack.Screen name="bag" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
                  <Stack.Screen name="pass" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
                  <Stack.Screen name="beauty-profile" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
                  <Stack.Screen name="order/[id]" options={{ gestureEnabled: false }} />
                </Stack>
                {!splashDone ? (
                  <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    <BrandSplash onDone={() => setSplashDone(true)} />
                  </View>
                ) : null}
              </ProductSheetProvider>
            </ToastProvider>
          </StoreProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: color.canvas } });
