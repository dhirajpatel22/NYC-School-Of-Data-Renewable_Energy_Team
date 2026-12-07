import Papa from 'papaparse'
import childrenUrl from '../../audit/decarbonization_overlap_audit_children.csv?url'
import groupsUrl from '../../audit/decarbonization_overlap_audit_groups.csv?url'
import binReviewUrl from '../../audit/decarbonization_BIN_3000000_review.csv?url'
import summaryUrl from '../../audit/decarbonization_overlap_audit_summary.md?url'
import type { AuditConfidence, OverlapAudit, OverlapGroup, OverlapRelationship } from '../types/overlap'
import { getDisjointAuditSummaryAdjustment } from '../utils/overlap'

type CsvRow = Record<string, string>

const confidenceValues = new Set<AuditConfidence>(['confirmed', 'likely', 'uncertain'])

const fetchText = async (url: string, label: string): Promise<string> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${label} could not be loaded (${response.status})`)
  return response.text()
}

const parseCsv = (text: string, label: string, requiredColumns: string[]): CsvRow[] => {
  const parsed = Papa.parse<CsvRow>(text, { header: true, skipEmptyLines: true })
  if (parsed.errors.length) {
    const firstError = parsed.errors[0]
    throw new Error(`${label} is invalid: ${firstError.message}`)
  }
  const columns = parsed.meta.fields ?? []
  const missingColumns = requiredColumns.filter(column => !columns.includes(column))
  if (missingColumns.length) throw new Error(`${label} is missing required columns: ${missingColumns.join(', ')}`)
  return parsed.data
}

const requiredValue = (row: CsvRow, column: string, label: string): string => {
  const value = row[column]?.trim()
  if (!value) throw new Error(`${label} has an empty ${column}`)
  return value
}

const optionalValue = (row: CsvRow, column: string): string | null => row[column]?.trim() || null

const numberValue = (row: CsvRow, column: string, label: string): number | null => {
  const value = optionalValue(row, column)
  if (value === null) return null
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) throw new Error(`${label} has an invalid ${column}`)
  return parsed
}

const nonnegativeNumberValue = (row: CsvRow, column: string, label: string): number | null => {
  const parsed = numberValue(row, column, label)
  if (parsed !== null && parsed < 0) throw new Error(`${label} has a negative ${column}`)
  return parsed
}

const confidenceValue = (row: CsvRow, label: string): AuditConfidence => {
  const value = requiredValue(row, 'confidence', label).toLowerCase() as AuditConfidence
  if (!confidenceValues.has(value)) throw new Error(`${label} has an unsupported confidence: ${value}`)
  return value
}

const jsonStringArray = (row: CsvRow, column: string, label: string): string[] => {
  const value = optionalValue(row, column)
  if (value === null) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new Error(`${label} has invalid JSON in ${column}`)
  }
  if (!Array.isArray(parsed) || parsed.some(item => typeof item !== 'string')) {
    throw new Error(`${label} has an invalid ${column} list`)
  }
  return parsed
}

const parseSummaryValues = (markdown: string): {
  datasetEmissions: number
  datasetAshpCost: number
  datasetGshpCost: number
  screeningExposure: number
  screeningAshpCost: number
  screeningGshpCost: number
  expectedGroups: number
  expectedRelationships: number
} => {
  const metricValues = (label: string): number[] => {
    const row = markdown.split(/\r?\n/).find(line => line.split('|')[1]?.trim() === label)
    if (!row) throw new Error(`The overlap summary has no ${label} row`)
    const cells = row.split('|').slice(1, -1).map(cell => cell.trim())
    const values = cells.slice(1, 3).map(value => Number(value.replace(/[$,]/g, '')))
    if (values.length !== 2 || values.some(value => !Number.isFinite(value) || value < 0)) {
      throw new Error(`The overlap summary has invalid ${label} values`)
    }
    return values
  }
  const [datasetEmissions, screeningExposure] = metricValues('Emissions savings (tCO2e/year)')
  const [datasetAshpCost, screeningAshpCost] = metricValues('ASHP net-cost estimate ($)')
  const [datasetGshpCost, screeningGshpCost] = metricValues('GSHP net-cost estimate ($)')
  const inventory = markdown.match(/Audit output contains ([\d,]+) candidate aggregate groups and ([\d,]+) parent-child link rows\./)
  if (!inventory) throw new Error('The overlap summary has no audit inventory counts')
  const expectedGroups = Number(inventory[1].replace(/,/g, ''))
  const expectedRelationships = Number(inventory[2].replace(/,/g, ''))
  if (!Number.isInteger(expectedGroups) || !Number.isInteger(expectedRelationships)) {
    throw new Error('The overlap summary has invalid audit inventory counts')
  }
  return {
    datasetEmissions,
    datasetAshpCost,
    datasetGshpCost,
    screeningExposure,
    screeningAshpCost,
    screeningGshpCost,
    expectedGroups,
    expectedRelationships,
  }
}

const optionalText = async (url: string, label: string, warnings: string[]): Promise<string | null> => {
  try {
    return await fetchText(url, label)
  } catch (error) {
    warnings.push(error instanceof Error ? error.message : `${label} could not be loaded`)
    return null
  }
}

export const loadOverlapAudit = async (): Promise<OverlapAudit> => {
  const [groupsText, childrenText] = await Promise.all([
    fetchText(groupsUrl, 'Overlap groups audit'),
    fetchText(childrenUrl, 'Overlap child relationships audit'),
  ])
  const groups = parseCsv(groupsText, 'Overlap groups audit', [
    'audit_group_id',
    'confidence',
    'parent_property_id',
    'child_count',
    'child_property_ids',
    'potential_duplicate_emissions_tco2e',
    'potential_duplicate_ashp_cost',
    'potential_duplicate_gshp_cost',
  ])
  const children = parseCsv(childrenText, 'Overlap child relationships audit', [
    'audit_group_id',
    'confidence',
    'rationale',
    'shared_BINs',
    'shared_BBLs',
    'parent_property_id',
    'parent_property_name',
    'parent_emissions_saved_tco2e',
    'child_property_id',
    'child_property_name',
    'child_emissions_saved_tco2e',
  ])
  if (groups.length === 0 || children.length === 0) throw new Error('The overlap audit contains no group or relationship records')

  const groupsById = new Map<string, CsvRow>()
  const parsedGroups = new Map<string, OverlapGroup>()
  for (const group of groups) {
    const groupId = requiredValue(group, 'audit_group_id', 'Overlap groups audit')
    if (groupsById.has(groupId)) throw new Error(`The overlap groups audit repeats group ${groupId}`)
    const confidence = confidenceValue(group, `Overlap group ${groupId}`)
    const parentPropertyId = requiredValue(group, 'parent_property_id', `Overlap group ${groupId}`)
    const childCount = numberValue(group, 'child_count', `Overlap group ${groupId}`)
    if (childCount === null || !Number.isInteger(childCount) || childCount < 1) {
      throw new Error(`Overlap group ${groupId} has an invalid child_count`)
    }
    const childPropertyIds = jsonStringArray(group, 'child_property_ids', `Overlap group ${groupId}`)
    if (
      childPropertyIds.length !== childCount ||
      new Set(childPropertyIds).size !== childPropertyIds.length ||
      childPropertyIds.includes(parentPropertyId)
    ) {
      throw new Error(`Overlap group ${groupId} has an invalid child_property_ids list`)
    }
    groupsById.set(groupId, group)
    parsedGroups.set(groupId, {
      auditGroupId: groupId,
      confidence,
      propertyIds: [parentPropertyId, ...childPropertyIds],
      potentialDuplicateSavings: nonnegativeNumberValue(group, 'potential_duplicate_emissions_tco2e', `Overlap group ${groupId}`),
      potentialDuplicateAshpCost: nonnegativeNumberValue(group, 'potential_duplicate_ashp_cost', `Overlap group ${groupId}`),
      potentialDuplicateGshpCost: nonnegativeNumberValue(group, 'potential_duplicate_gshp_cost', `Overlap group ${groupId}`),
    })
  }

  const childCounts = new Map<string, number>()
  const childrenByGroup = new Map<string, Set<string>>()
  const relationships: OverlapRelationship[] = children.map((row, index) => {
    const label = `Overlap relationship row ${index + 2}`
    const groupId = requiredValue(row, 'audit_group_id', label)
    const group = groupsById.get(groupId)
    if (!group) throw new Error(`${label} references missing group ${groupId}`)
    const confidence = confidenceValue(row, label)
    const parentPropertyId = requiredValue(row, 'parent_property_id', label)
    if (confidence !== group.confidence.toLowerCase() || parentPropertyId !== group.parent_property_id.trim()) {
      throw new Error(`${label} disagrees with group ${groupId} on confidence or parent property ID`)
    }
    childCounts.set(groupId, (childCounts.get(groupId) ?? 0) + 1)
    const groupChildren = childrenByGroup.get(groupId) ?? new Set<string>()
    if (groupChildren.has(requiredValue(row, 'child_property_id', label))) {
      throw new Error(`${label} duplicates a child in group ${groupId}`)
    }
    groupChildren.add(requiredValue(row, 'child_property_id', label))
    childrenByGroup.set(groupId, groupChildren)
    return {
      auditGroupId: groupId,
      confidence,
      rationale: requiredValue(row, 'rationale', label),
      sharedBins: jsonStringArray(row, 'shared_BINs', label),
      sharedBbls: jsonStringArray(row, 'shared_BBLs', label),
      parentPropertyId,
      parentPropertyName: optionalValue(row, 'parent_property_name'),
      parentEmissionsSaved: numberValue(row, 'parent_emissions_saved_tco2e', label),
      childPropertyId: requiredValue(row, 'child_property_id', label),
      childPropertyName: optionalValue(row, 'child_property_name'),
      childEmissionsSaved: numberValue(row, 'child_emissions_saved_tco2e', label),
    }
  })

  for (const [groupId, group] of groupsById) {
    const expected = Number(group.child_count)
    const actual = childCounts.get(groupId) ?? 0
    if (expected !== actual) throw new Error(`Overlap group ${groupId} lists ${expected} children but has ${actual} relationship rows`)
    const expectedChildren = new Set(parsedGroups.get(groupId)?.propertyIds.slice(1) ?? [])
    const actualChildren = childrenByGroup.get(groupId) ?? new Set<string>()
    if (expectedChildren.size !== actualChildren.size || [...expectedChildren].some(propertyId => !actualChildren.has(propertyId))) {
      throw new Error(`Overlap group ${groupId} child_property_ids disagree with relationship rows`)
    }
  }

  const relationshipsByPropertyId = new Map<string, OverlapRelationship[]>()
  for (const relationship of relationships) {
    for (const propertyId of [relationship.parentPropertyId, relationship.childPropertyId]) {
      const propertyRelationships = relationshipsByPropertyId.get(propertyId) ?? []
      propertyRelationships.push(relationship)
      relationshipsByPropertyId.set(propertyId, propertyRelationships)
    }
  }

  const warnings: string[] = []
  let isComplete = false
  let auditedDatasetEmissionsTco2e: number | null = null
  let auditedDatasetAshpCost: number | null = null
  let auditedDatasetGshpCost: number | null = null
  let screeningExposureTco2e: number | null = null
  const summaryText = await optionalText(summaryUrl, 'Overlap audit summary', warnings)
  if (summaryText !== null) {
    try {
      const summaryValues = parseSummaryValues(summaryText)
      auditedDatasetEmissionsTco2e = summaryValues.datasetEmissions
      auditedDatasetAshpCost = summaryValues.datasetAshpCost
      auditedDatasetGshpCost = summaryValues.datasetGshpCost
      screeningExposureTco2e = summaryValues.screeningExposure
      const inventoryMatches = groups.length === summaryValues.expectedGroups && children.length === summaryValues.expectedRelationships
      if (!inventoryMatches) {
        warnings.push(`Overlap audit is incomplete: loaded ${groups.length} groups and ${children.length} links; the summary lists ${summaryValues.expectedGroups} groups and ${summaryValues.expectedRelationships} links`)
      }
      const combinedAdjustment = getDisjointAuditSummaryAdjustment([...parsedGroups.values()])
      const groupExposure = combinedAdjustment.savings
      const exposureMatches =
        groupExposure !== null &&
        combinedAdjustment.ashpCost !== null &&
        combinedAdjustment.gshpCost !== null &&
        Math.abs(groupExposure - summaryValues.screeningExposure) <= 0.02 &&
        Math.abs(combinedAdjustment.ashpCost - summaryValues.screeningAshpCost) <= 0.02 &&
        Math.abs(combinedAdjustment.gshpCost - summaryValues.screeningGshpCost) <= 0.02
      if (!exposureMatches) warnings.push('Disjoint confirmed+likely group exposures do not match the overlap summary')
      const adjustmentsComplete = combinedAdjustment.ashpCost !== null && combinedAdjustment.gshpCost !== null
      if (!adjustmentsComplete) warnings.push('Disjoint confirmed+likely cost adjustment values are incomplete')
      isComplete = inventoryMatches && exposureMatches && adjustmentsComplete
    } catch (error) {
      warnings.push(error instanceof Error ? error.message : 'The overlap summary is invalid')
    }
  }
  let genericBinReviewRecordCount: number | null = null
  const binReviewText = await optionalText(binReviewUrl, 'BIN 3000000 audit review', warnings)
  if (binReviewText !== null) {
    try {
      genericBinReviewRecordCount = parseCsv(binReviewText, 'BIN 3000000 audit review', ['property_id']).length
    } catch (error) {
      warnings.push(error instanceof Error ? error.message : 'The BIN 3000000 audit review is invalid')
    }
  }

  return {
    isComplete,
    relationships,
    groups: [...parsedGroups.values()],
    relationshipsByPropertyId,
    auditedDatasetEmissionsTco2e,
    auditedDatasetAshpCost,
    auditedDatasetGshpCost,
    screeningExposureTco2e,
    genericBinReviewRecordCount,
    warnings,
  }
}
