import { useCallback } from 'react'
import { archiveAwareRequest } from './archive-mode'
import { useTeamResource } from './use-team-resource'

export type Page<T> = { items: T[]; page: number; pages: number; total: number }

export async function publicRequest<T>(path: string, signal?: AbortSignal, init?: RequestInit): Promise<T> {
  return archiveAwareRequest<T>('/public' + path, signal, init)
}

export function usePublic<T>(path: string | null, options?: Parameters<typeof useTeamResource>[2]) {
  const load = useCallback((signal: AbortSignal) => publicRequest<T>(path!, signal), [path])
  return useTeamResource<T>(path === null ? null : 'public:' + path, load, options)
}
