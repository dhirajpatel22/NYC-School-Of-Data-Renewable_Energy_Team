import type { AuditConfidence, OverlapAudit, OverlapGroup, OverlapRelationship } from '../types/overlap'

export interface DisjointOverlapAdjustment {
  groupCount: number
  savings: number | null
  ashpCost: number | null
  gshpCost: number | null
}

export interface ConflictScreeningResult<T> {
  retained: T[]
  excluded: Array<{ record: T; conflictsWithPropertyId: string }>
}

const confidenceRank: Record<AuditConfidence, number> = {
  uncertain: 1,
  likely: 2,
  confirmed: 3,
}

export const getRecordRelationships = (audit: OverlapAudit, propertyId: string): OverlapRelationship[] =>
  audit.relationshipsByPropertyId.get(propertyId) ?? []

export const getHighestRecordConfidence = (relationships: OverlapRelationship[]): AuditConfidence | null =>
  relationships.reduce<AuditConfidence | null>((highest, relationship) =>
    highest === null || confidenceRank[relationship.confidence] > confidenceRank[highest]
      ? relationship.confidence
      : highest, null)

export const getSelectedRelationships = (
  propertyIds: Set<string>,
  audit: OverlapAudit,
): OverlapRelationship[] => audit.relationships.filter(relationship =>
  propertyIds.has(relationship.parentPropertyId) && propertyIds.has(relationship.childPropertyId))

export const getConflictAdjacency = (
  audit: OverlapAudit,
): Map<string, Set<string>> => {
  const adjacency = new Map<string, Set<string>>()
  for (const relationship of audit.relationships) {
    if (relationship.confidence !== 'confirmed') continue
    const parentChildren = adjacency.get(relationship.parentPropertyId) ?? new Set<string>()
    const childParents = adjacency.get(relationship.childPropertyId) ?? new Set<string>()
    parentChildren.add(relationship.childPropertyId)
    childParents.add(relationship.parentPropertyId)
    adjacency.set(relationship.parentPropertyId, parentChildren)
    adjacency.set(relationship.childPropertyId, childParents)
  }
  return adjacency
}

export const screenConflictRanking = <T extends { propertyId: string }>(
  ranked: T[],
  audit: OverlapAudit,
): ConflictScreeningResult<T> => {
  const adjacency = getConflictAdjacency(audit)
  const selectedIds = new Set<string>()
  const retained: T[] = []
  const excluded: ConflictScreeningResult<T>['excluded'] = []
  for (const record of ranked) {
    const conflicts = adjacency.get(record.propertyId)
    const conflictingPropertyId = conflicts && [...conflicts].find(propertyId => selectedIds.has(propertyId))
    if (conflictingPropertyId) {
      excluded.push({ record, conflictsWithPropertyId: conflictingPropertyId })
      continue
    }
    selectedIds.add(record.propertyId)
    retained.push(record)
  }
  return { retained, excluded }
}

const getDisjointGroups = (groups: OverlapGroup[], includeLikely: boolean): OverlapGroup[] => {
  const groupConfidenceRank: Record<AuditConfidence, number> = { confirmed: 0, likely: 1, uncertain: 2 }
  const accepted: OverlapGroup[] = []
  const seenProperties = new Set<string>()
  const candidates = groups
    .filter(group => group.confidence === 'confirmed' || (includeLikely && group.confidence === 'likely'))
    .sort((left, right) =>
      groupConfidenceRank[left.confidence] - groupConfidenceRank[right.confidence] ||
      left.auditGroupId.localeCompare(right.auditGroupId))
  for (const group of candidates) {
    if (group.propertyIds.some(propertyId => seenProperties.has(propertyId))) continue
    accepted.push(group)
    group.propertyIds.forEach(propertyId => seenProperties.add(propertyId))
  }
  return accepted
}

export const getDisjointOverlapGroups = (groups: OverlapGroup[]): OverlapGroup[] =>
  getDisjointGroups(groups, false)

const getOverlapAdjustment = (accepted: OverlapGroup[]): DisjointOverlapAdjustment => {
  const totalIfComplete = (values: Array<number | null>): number | null =>
    values.every((value): value is number => value !== null)
      ? values.reduce((total, value) => total + value, 0)
      : null
  return {
    groupCount: accepted.length,
    savings: totalIfComplete(accepted.map(group => group.potentialDuplicateSavings)),
    ashpCost: totalIfComplete(accepted.map(group => group.potentialDuplicateAshpCost)),
    gshpCost: totalIfComplete(accepted.map(group => group.potentialDuplicateGshpCost)),
  }
}

export const getDisjointOverlapAdjustment = (groups: OverlapGroup[]): DisjointOverlapAdjustment =>
  getOverlapAdjustment(getDisjointOverlapGroups(groups))

export const getDisjointAuditSummaryAdjustment = (groups: OverlapGroup[]): DisjointOverlapAdjustment =>
  getOverlapAdjustment(getDisjointGroups(groups, true))

export const getGrossOverlapExposure = (
  groups: OverlapGroup[],
  confidence: AuditConfidence,
): DisjointOverlapAdjustment => {
  const candidates = groups.filter(group => group.confidence === confidence)
  const totalIfComplete = (values: Array<number | null>): number | null =>
    values.every((value): value is number => value !== null)
      ? values.reduce((total, value) => total + value, 0)
      : null
  return {
    groupCount: candidates.length,
    savings: totalIfComplete(candidates.map(group => group.potentialDuplicateSavings)),
    ashpCost: totalIfComplete(candidates.map(group => group.potentialDuplicateAshpCost)),
    gshpCost: totalIfComplete(candidates.map(group => group.potentialDuplicateGshpCost)),
  }
}

export const getDisjointPropertyMetricExposure = (
  groups: OverlapGroup[],
  propertyMetrics: ReadonlyMap<string, number | null>,
): number | null => {
  const groupExposures = getDisjointOverlapGroups(groups).map(group => {
    const [parentPropertyId, ...childPropertyIds] = group.propertyIds
    const parentValue = propertyMetrics.get(parentPropertyId)
    const childValues = childPropertyIds.map(propertyId => propertyMetrics.get(propertyId))
    if (typeof parentValue !== 'number' || !Number.isFinite(parentValue) || childValues.length === 0) {
      return null
    }
    let childTotal = 0
    for (const value of childValues) {
      if (typeof value !== 'number' || !Number.isFinite(value)) return null
      childTotal += value
    }
    return Math.min(parentValue, childTotal)
  })
  return groupExposures.every((value): value is number => value !== null)
    ? groupExposures.reduce((total, value) => total + value, 0)
    : null
}

export const confidenceLabel = (confidence: AuditConfidence): string => ({
  confirmed: 'Confirmed audit link',
  likely: 'Likely audit link',
  uncertain: 'Uncertain audit link',
})[confidence]
