import { router, useFocusEffect } from 'expo-router'
import { useCallback } from 'react'
import { Alert, BackHandler, Keyboard, Platform } from 'react-native'
import { backAction } from './fan-experience'
import { useFanPreferences } from './fan-preferences'

/** Installed only while Home itself is focused. Leave nested screens, modals and tab history to their owners. */
export function useHomeBack() {
  const { confirmExit, tourStep, finishTour } = useFanPreferences()
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android') return
    let showing = false
    function dismiss() { showing = false }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showing) return true
      const action = backAction({ keyboard: Keyboard.isVisible(), tour: tourStep === 'welcome', canGoBack: router.canGoBack(), confirm: confirmExit })
      if (action === 'system') return false
      if (action === 'keyboard') Keyboard.dismiss()
      if (action === 'dismissTour') finishTour()
      if (action === 'confirm') {
        showing = true
        Alert.alert('NPL Zimbabwe', 'Do you want to exit the app?', [
          { text: 'Stay', style: 'cancel', onPress: dismiss },
          { text: 'Exit', onPress: () => { dismiss(); BackHandler.exitApp() } },
        ], { cancelable: true, onDismiss: dismiss })
      }
      return true
    })
    return () => subscription.remove()
  }, [confirmExit, tourStep, finishTour]))
}
