"use client"

import { useCallback, useEffect, useState } from "react"
import { getSquads, getUsers } from "@/lib/api"
import type { Squad, User } from "@/lib/domain-data"

type UseAdminDataResult = {
  users: User[]
  squads: Squad[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
}

type AdminDataCacheEntry = {
  users: User[]
  squads: Squad[]
  fetchedAt: number
}

const ADMIN_DATA_TTL_MS = 60_000
const adminDataCache = new Map<string, AdminDataCacheEntry>()
const inFlightAdminData = new Map<string, Promise<AdminDataCacheEntry>>()

export function invalidateAdminDataCache(requesterId: string) {
  adminDataCache.delete(requesterId)
}

export function useAdminData(requesterId?: string | null): UseAdminDataResult {
  const [users, setUsers] = useState<User[]>([])
  const [squads, setSquads] = useState<Squad[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!requesterId) {
      setUsers([])
      setSquads([])
      setError(null)
      setLoading(false)
      return
    }

    const cached = adminDataCache.get(requesterId)
    if (cached) {
      setUsers(cached.users)
      setSquads(cached.squads)
    }

    const isFreshCache =
      Boolean(cached) && Date.now() - Number(cached?.fetchedAt || 0) < ADMIN_DATA_TTL_MS
    if (isFreshCache) {
      setError(null)
      setLoading(false)
      return
    }

    if (!cached) {
      setLoading(true)
    }
    setError(null)

    try {
      let requestPromise = inFlightAdminData.get(requesterId)

      if (!requestPromise) {
        requestPromise = (async () => {
          const [usersPayload, squadsPayload] = await Promise.all([
            getUsers(requesterId),
            getSquads(requesterId),
          ])
          const nextEntry: AdminDataCacheEntry = {
            users: usersPayload,
            squads: squadsPayload,
            fetchedAt: Date.now(),
          }
          adminDataCache.set(requesterId, nextEntry)
          return nextEntry
        })()

        inFlightAdminData.set(requesterId, requestPromise)
        void requestPromise.finally(() => {
          if (inFlightAdminData.get(requesterId) === requestPromise) {
            inFlightAdminData.delete(requesterId)
          }
        })
      }

      const nextEntry = await requestPromise
      setUsers(nextEntry.users)
      setSquads(nextEntry.squads)
    } catch (requestError) {
      if (!cached) {
        setUsers([])
        setSquads([])
      }
      setError(requestError instanceof Error ? requestError.message : "Erro ao carregar dados administrativos")
    } finally {
      setLoading(false)
    }
  }, [requesterId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!requesterId) return

    const intervalId = window.setInterval(() => {
      void Promise.all([
        getUsers(requesterId, { skipCache: true }),
        getSquads(requesterId, { skipCache: true }),
      ])
        .then(([usersPayload, squadsPayload]) => {
          const nextEntry: AdminDataCacheEntry = {
            users: usersPayload,
            squads: squadsPayload,
            fetchedAt: Date.now(),
          }
          adminDataCache.set(requesterId, nextEntry)
          setUsers(nextEntry.users)
          setSquads(nextEntry.squads)
          setError(null)
        })
        .catch((requestError) => {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Erro ao carregar dados administrativos"
          )
        })
    }, 30_000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [requesterId])

  return { users, squads, loading, error, refresh }
}
