import { useEffect, useState } from 'react'
import { api, errorMessage } from '../services/api'

export function useApi<T>(path: string, revision = 0): { data?: T; error?: string } {
  const [request, setRequest] = useState<{ path: string; revision: number; data?: T; error?: string }>()
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api.get<T>(path, { signal: controller.signal }).then(
      ({ data }) => { if (!controller.signal.aborted) setRequest({ path, revision, data }) },
      error => { if (!controller.signal.aborted) setRequest({ path, revision, error: errorMessage(error) }) },
    )
    return () => controller.abort()
  }, [path, revision])
  return request?.path === path && request.revision === revision ? request : {}
}
