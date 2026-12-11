import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { palettes } from '@/constants/theme'
import { StoreProvider, useStore } from '@/lib/store'

function ThemedStack() {
  const { settings } = useStore()
  const theme = settings.highContrast ? palettes.contrast : palettes.standard
  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }} />
      <StatusBar style={settings.highContrast ? 'light' : 'dark'} />
    </>
  )
}

export default function RootLayout() {
  return (
    <AppProviders>
      <StoreProvider>
        <ThemedStack />
      </StoreProvider>
    </AppProviders>
  )
}
