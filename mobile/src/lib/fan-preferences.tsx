import AsyncStorage from '@react-native-async-storage/async-storage'
import { router, usePathname } from 'expo-router'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Alert } from 'react-native'
import { confirmKey, initialTour, nextTourOnNavigation, tourKey, type Tour, type TourStep } from './fan-experience'

type Preferences = {
  ready: boolean
  confirmExit: boolean
  setConfirmExit: (on: boolean) => void
  tourStep?: TourStep
  tourMatchId?: number
  replayTour: () => void
  openScorecard: (id: number) => void
  openFixtures: () => void
  openClubs: () => void
  finishTour: () => void
}
const Context = createContext<Preferences | null>(null)
export function useFanPreferences() {
  const preferences = useContext(Context)
  if (!preferences) throw new Error('FanPreferencesProvider is missing')
  return preferences
}

export function FanPreferencesProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [confirmExit, setConfirm] = useState(true)
  const [tour, setTour] = useState<Tour>(null)
  const path = usePathname()
  const [previousPath, setPreviousPath] = useState(path)
  const [launchPath] = useState(path)

  // Adjust only on actual navigation. The next step is selected before its route opens.
  if (path !== previousPath) {
    setPreviousPath(path)
    setTour(nextTourOnNavigation(tour, path))
  }

  useEffect(() => {
    let active = true
    void Promise.all([AsyncStorage.getAllKeys(), AsyncStorage.getItem(confirmKey)]).then(([keys, flag]) => {
      if (!active) return
      setConfirm(flag !== 'off')
      setTour(nextTourOnNavigation(initialTour(keys), launchPath))
    }).catch(() => {
      // A storage failure should never force a tour or prevent a deep link from opening.
    }).finally(() => { if (active) setReady(true) })
    return () => { active = false }
  }, [launchPath])

  const setConfirmExit = useCallback((on: boolean) => {
    setConfirm(on)
    void AsyncStorage.setItem(confirmKey, on ? 'on' : 'off').catch(() => {
      Alert.alert('Preference not saved', 'This change applies until you close NPL. Try saving it again later.')
    })
  }, [])
  const finishTour = useCallback(() => {
    setTour(null)
    void AsyncStorage.setItem(tourKey, 'seen').catch(() => undefined)
  }, [])
  const value = useMemo<Preferences>(() => ({
    ready, confirmExit, setConfirmExit, tourStep: tour?.step, tourMatchId: tour?.matchId, finishTour,
    replayTour() {
      setTour({ step: 'welcome' })
      router.navigate('/home')
    },
    openScorecard(id) {
      setTour({ step: 'innings', matchId: id })
      router.push({ pathname: '/home/page', params: { path: '/matches/' + id, section: 'scorecard' } })
    },
    openFixtures() {
      setTour({ step: 'fixtures' })
      router.navigate({ pathname: '/results', params: { mode: 'fixtures' } })
    },
    openClubs() {
      setTour({ step: 'clubs' })
      router.navigate('/account')
    },
  }), [ready, confirmExit, setConfirmExit, tour, finishTour])
  return <Context.Provider value={value}>{children}</Context.Provider>
}
