import { useEffect, useEffectEvent, useState } from 'react'

export function useResource<T>(url: string | null, beforeDisplay?: () => void) {
  const prepare = useEffectEvent(() => beforeDisplay?.())
  const [attempt, setAttempt] = useState(0)
  const key = `${url}:${attempt}`
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>()
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 20000)
    let active = true
    void fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.message || 'Could not load this resource.')
        if (active) {
          prepare()
          setResult({ key, data })
        }
      })
      .catch((error: Error) => {
        if (active)
          setResult({
            key,
            error:
              error.name === 'AbortError'
                ? 'This resource took too long to load. Please try again.'
                : error.message,
          })
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      active = false
      clearTimeout(timeout)
      controller.abort()
    }
  }, [url, key])
  return {
    data: result?.key === key ? result.data : undefined,
    error: result?.key === key ? result.error : undefined,
    retry: () => setAttempt((value) => value + 1),
  }
}
