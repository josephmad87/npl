import '../lib/test-network-block'
import { FanPreferencesProvider } from '../lib/fan-preferences'
import { Stack } from 'expo-router'
import { AppHeader } from '../components/app-header'
import { NotificationLinks } from '../components/notification-links'

export default function Layout() {
  return <FanPreferencesProvider>
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: true, header: () => <AppHeader /> }} />
    </Stack>
    <NotificationLinks />
  </FanPreferencesProvider>
}
