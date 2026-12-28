import { Stack } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'

export default function TabStack() {
  // Native tabs can move to the side. Leave vertical insets to the header and scroll views.
  return <SafeAreaView edges={['left', 'right']} style={{ flex: 1 }}>
    <Stack screenOptions={{ headerShown: false }} />
  </SafeAreaView>
}
