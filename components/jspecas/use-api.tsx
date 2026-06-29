"use client"

import { useCallback, useEffect, useState } from "react"

/**
 * Hook de carregamento de dados da API.
 *   const { data, loading, error, refetch } = useApi(() => apiGet<Foo>("/foo"), [])
 * `deps` controla quando refazer o fetch (igual ao array de deps do useEffect).
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const memoFetcher = useCallback(fetcher, deps)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await memoFetcher()
      setData(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao carregar")
    } finally {
      setLoading(false)
    }
  }, [memoFetcher])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    memoFetcher()
      .then((result) => {
        if (active) setData(result)
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Erro ao carregar")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [memoFetcher])

  return { data, loading, error, refetch: load }
}
