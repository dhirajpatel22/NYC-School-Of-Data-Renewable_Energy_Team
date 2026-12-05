import type { Building } from '../types/building'

export type ScenarioStrategy = 'Maximum emissions reduction' | 'Cost efficiency' | 'Balanced'

export interface ScenarioSelection {
  selected: Building[]
  skippedConflictCount: number
  invested: number
}

export const selectScenarioBuildings = (
  buildings: Building[],
  budget: number,
  limit: number,
  minScore: number,
  borough: string,
  strategy: ScenarioStrategy,
  conflictAdjacency: ReadonlyMap<string, ReadonlySet<string>>,
): ScenarioSelection => {
  const candidates = buildings.filter(building =>
    building.netCost !== null && building.netCost > 0 && building.emissionsSaved !== null &&
    (building.score !== null && building.score >= minScore) && (!borough || building.borough === borough),
  )
  const ranked = [...candidates].sort((a, b) => {
    const efficiencyA = (a.emissionsSaved || 0) / a.netCost!
    const efficiencyB = (b.emissionsSaved || 0) / b.netCost!
    if (strategy === 'Maximum emissions reduction') return (b.emissionsSaved || 0) - (a.emissionsSaved || 0)
    if (strategy === 'Cost efficiency') return efficiencyB - efficiencyA
    const scoreA = (a.score || 0) / 100 + 0.7 * efficiencyA * 100000
    const scoreB = (b.score || 0) / 100 + 0.7 * efficiencyB * 100000
    return scoreB - scoreA
  })
  const selected: Building[] = []
  const selectedIds = new Set<string>()
  let invested = 0
  let skippedConflictCount = 0
  for (const building of ranked) {
    if (selected.length >= limit) break
    if (invested + building.netCost! > budget) continue
    const conflicts = conflictAdjacency.get(building.propertyId)
    if (conflicts && [...conflicts].some(propertyId => selectedIds.has(propertyId))) {
      skippedConflictCount += 1
      continue
    }
    selected.push(building)
    selectedIds.add(building.propertyId)
    invested += building.netCost!
  }
  return { selected, skippedConflictCount, invested }
}
