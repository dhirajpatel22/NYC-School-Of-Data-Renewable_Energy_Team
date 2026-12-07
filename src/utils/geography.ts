import type { GeographicLocation, PropertyBinMapping } from '../types/building'

const normalizeBin = (value: string | null): string | null => {
  if (!value) return null
  const bin = value.trim().replace(/\.0+$/, '')
  return /^\d{7}$/.test(bin) && /^[1-5]/.test(bin) && bin.slice(1) !== '000000'
    ? bin
    : null
}

export const buildPropertyBinMapping = (locations: GeographicLocation[]): PropertyBinMapping => {
  const binsByProperty = new Map<string, Set<string>>()
  for (const location of locations) {
    if (location.matchType !== 'BIN') continue
    const bin = normalizeBin(location.bin)
    if (!bin) continue
    const bins = binsByProperty.get(location.propertyId) ?? new Set<string>()
    bins.add(bin)
    binsByProperty.set(location.propertyId, bins)
  }
  return new Map([...binsByProperty].map(([propertyId, bins]) => [propertyId, [...bins].sort()]))
}

export const uniqueBinIds = (mapping: PropertyBinMapping): Set<string> =>
  new Set([...mapping.values()].flatMap(bins => [...bins]))
