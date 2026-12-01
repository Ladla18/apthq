import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchHqBrandConfig,
  fetchHqBrandConfigs,
  patchHqBrandConfig,
} from '../lib/brandConfigApi'
import { brandConfigKeys } from '../lib/queryKeys'
import type { BrandConfigObject } from '../types/brandConfig'

export function useHqBrandConfig(broker: string, enabled: boolean) {
  const slug = broker.trim()
  return useQuery({
    queryKey: brandConfigKeys.one(slug),
    queryFn: ({ signal }) => fetchHqBrandConfig(slug, signal),
    enabled: enabled && slug.length > 0 && slug !== 'all',
    retry: false,
  })
}

export function useHqBrandConfigs(configType: string, enabled: boolean) {
  return useQuery({
    queryKey: brandConfigKeys.every(configType),
    queryFn: ({ signal }) => fetchHqBrandConfigs(configType, signal),
    enabled,
    retry: false,
  })
}

export function usePatchHqBrandConfig() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      broker,
      config,
    }: {
      broker: string
      config: BrandConfigObject
    }) => patchHqBrandConfig(broker, config),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: brandConfigKeys.one(variables.broker.trim()),
      })
      void queryClient.invalidateQueries({ queryKey: brandConfigKeys.all })
    },
  })
}
