import {
  Montserrat_300Light,
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
  useFonts,
} from '@expo-google-fonts/montserrat';
import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_500Medium,
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';

import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { CartProvider } from '@/contexts/cart-context';
import { PushProvider } from '@/contexts/push-context';
import { useNotificationObserver } from '@/hooks/use-notification-observer';

SplashScreen.preventAutoHideAsync();

function RootNavigator({ fontsReady }: { fontsReady: boolean }): React.JSX.Element | null {
  const { isAuthenticated, isAdmin, canManageStore, loading } = useAuth();
  const ready = fontsReady && !loading;

  // Terima push + buka layar pesanan saat notifikasi di-tap.
  useNotificationObserver(ready, isAuthenticated);

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#fff8f7' },
      }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="home" />
      <Stack.Screen name="product" />

      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
      </Stack.Protected>

      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="profile" />
        <Stack.Screen name="avatar-camera" />
        <Stack.Screen name="profile-edit" />
        <Stack.Screen name="password" />
        <Stack.Screen name="orders" />
        <Stack.Screen name="order/[id]" />
        <Stack.Screen name="cart" />
        <Stack.Screen name="checkout" />
        <Stack.Screen name="addresses" />
        <Stack.Screen name="address/[id]" />

        <Stack.Protected guard={canManageStore}>
          <Stack.Screen name="seller/index" />
          <Stack.Screen name="seller/store" />
          <Stack.Screen name="seller/products" />
          <Stack.Screen name="seller/product/[id]" />
          <Stack.Screen name="seller/orders" />
          <Stack.Screen name="seller/order/[id]" />
        </Stack.Protected>

        <Stack.Protected guard={isAdmin}>
          <Stack.Screen name="admin/index" />
          <Stack.Screen name="admin/users" />
          <Stack.Screen name="admin/user/[id]" />
          <Stack.Screen name="admin/sellers" />
          <Stack.Screen name="admin/seller/[id]" />
          <Stack.Screen name="admin/categories" />
          <Stack.Screen name="admin/subcategories" />
          <Stack.Screen name="admin/orders" />
          <Stack.Screen name="admin/order/[id]" />
        </Stack.Protected>
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_700Bold,
    PlayfairDisplay_500Medium,
    PlayfairDisplay_400Regular,
    Montserrat_300Light,
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
  });

  return (
    <AuthProvider>
      {/* Layar berlatar terang, jadi ikonnya gelap; kamera memakai gaya sendiri. */}
      <StatusBar style="dark" />
      <PushProvider>
        <CartProvider>
          <RootNavigator fontsReady={fontsLoaded || Boolean(fontError)} />
        </CartProvider>
      </PushProvider>
    </AuthProvider>
  );
}
