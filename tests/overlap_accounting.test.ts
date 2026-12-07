import assert from 'node:assert/strict'
import test from 'node:test'
import type { Building, GeographicLocation } from '../src/types/building.ts'
import type { OverlapAudit, OverlapRelationship } from '../src/types/overlap.ts'
import { sumUniquePropertyMetric } from '../src/utils/calculations.ts'
import { buildPropertyBinMapping } from '../src/utils/geography.ts'
import { getConflictAdjacency, getDisjointAuditSummaryAdjustment, getDisjointOverlapAdjustment, getDisjointPropertyMetricExposure, getGrossOverlapExposure, screenConflictRanking } from '../src/utils/overlap.ts'
import { selectScenarioBuildings } from '../src/utils/scenarioSelection.ts'

const makeBuilding = (
  propertyId: string,
  emissionsSaved: number,
  netCost: number,
  bin: string | null = null,
): Building => ({
  id: propertyId,
  propertyId,
  propertyName: null,
  address: null,
  bin,
  bbl: null,
  borough: 'Brooklyn',
  buildingType: null,
  floorArea: null,
  score: 90,
  priority: 'High',
  emissionsSaved,
  currentEmissions: null,
  energyUse: null,
  netCost,
  gshpNetCost: null,
  netCostPerSqft: null,
  costConfidence: null,
  feasibilityTier: null,
  costEfficiency: null,
  latitude: null,
  longitude: null,
  evidence: {
    ll87Address: null,
    ll87Name: null,
    auditDate: null,
    heatingType: null,
    heatingFuel: null,
  },
  raw: {},
})

const makeLocation = (
  propertyId: string,
  bin: string | null,
  matchType: GeographicLocation['matchType'],
): GeographicLocation => ({
  propertyId,
  bin,
  bbl: null,
  latitude: null,
  longitude: null,
  geographySource: null,
  matchType,
  matchStatus: 'unmatched',
  sourceFeatureId: null,
  buildingName: null,
  constructionYear: null,
  heightRoof: null,
  geometrySource: null,
  address: null,
  buildingClass: null,
  numFloors: null,
  numBuildings: null,
})

const makeAudit = (relationships: OverlapRelationship[]): OverlapAudit => ({
  isComplete: true,
  relationships,
  groups: [],
  relationshipsByPropertyId: new Map(),
  auditedDatasetEmissionsTco2e: null,
  auditedDatasetAshpCost: null,
  auditedDatasetGshpCost: null,
  screeningExposureTco2e: null,
  genericBinReviewRecordCount: null,
  warnings: [],
})

const relationship = (
  parentPropertyId: string,
  childPropertyId: string,
  confidence: OverlapRelationship['confidence'],
): OverlapRelationship => ({
  auditGroupId: `${parentPropertyId}-${childPropertyId}`,
  confidence,
  rationale: 'test relationship',
  sharedBins: [],
  sharedBbls: [],
  parentPropertyId,
  parentPropertyName: null,
  parentEmissionsSaved: null,
  childPropertyId,
  childPropertyName: null,
  childEmissionsSaved: null,
})

test('property metrics are counted once even when the property has multiple BINs or repeated map rows', () => {
  const building = makeBuilding('p1', 42, 100)
  const bins = buildPropertyBinMapping([
    makeLocation('p1', '1041824', 'BIN'),
    makeLocation('p1', '1041832', 'BIN'),
    makeLocation('p1', '1041824', 'BIN'),
    makeLocation('p1', '2000000', 'BIN'),
    makeLocation('p1', '1041824;1041832', 'BBL_fallback'),
  ])
  assert.deepEqual(bins.get('p1'), ['1041824', '1041832'])
  assert.equal(sumUniquePropertyMetric([building, building], row => row.emissionsSaved), 42)
})

test('confirmed pairs conflict while non-overlapping siblings and shared-BIN properties remain selectable', () => {
  const audit = makeAudit([
    relationship('parent', 'child-1', 'confirmed'),
    relationship('parent', 'child-2', 'confirmed'),
  ])
  const parent = makeBuilding('parent', 100, 10, '1234567')
  const child1 = makeBuilding('child-1', 30, 10)
  const child2 = makeBuilding('child-2', 20, 10)
  const unrelatedSharedBin = makeBuilding('unrelated', 25, 10, '1234567')
  const result = selectScenarioBuildings(
    [parent, child1, child2, unrelatedSharedBin],
    30,
    10,
    0,
    '',
    'Maximum emissions reduction',
    getConflictAdjacency(audit),
  )
  const selectedIds = result.selected.map(building => building.propertyId)
  assert.deepEqual(selectedIds, ['parent', 'unrelated'])
  assert.equal(selectedIds.includes('parent') && selectedIds.includes('child-1'), false)
  assert.ok(result.invested <= 30)

  const childrenOnly = selectScenarioBuildings(
    [child1, child2],
    20,
    10,
    0,
    '',
    'Maximum emissions reduction',
    getConflictAdjacency(audit),
  )
  assert.deepEqual(childrenOnly.selected.map(building => building.propertyId), ['child-1', 'child-2'])
})

test('only confirmed links exclude properties from the ranked screen', () => {
  const audit = makeAudit([
    relationship('confirmed-parent', 'confirmed-child', 'confirmed'),
    relationship('likely-parent', 'likely-child', 'likely'),
    relationship('uncertain-parent', 'uncertain-child', 'uncertain'),
  ])
  const ranked = [
    makeBuilding('confirmed-parent', 60, 10),
    makeBuilding('confirmed-child', 55, 10),
    makeBuilding('likely-parent', 50, 10),
    makeBuilding('likely-child', 40, 10),
    makeBuilding('uncertain-parent', 30, 10),
    makeBuilding('uncertain-child', 20, 10),
  ]
  const result = screenConflictRanking(ranked, audit)
  assert.deepEqual(result.retained.map(building => building.propertyId), [
    'confirmed-parent',
    'likely-parent',
    'likely-child',
    'uncertain-parent',
    'uncertain-child',
  ])
  assert.deepEqual(result.excluded, [{
    record: ranked[1],
    conflictsWithPropertyId: 'confirmed-parent',
  }])
})

test('confirmed-only adjustment is disjoint while likely and uncertain exposure stays auditable', () => {
  const groups = [
    { auditGroupId: 'A', confidence: 'confirmed' as const, propertyIds: ['p', 'c1'], potentialDuplicateSavings: 10, potentialDuplicateAshpCost: 20, potentialDuplicateGshpCost: 30 },
    { auditGroupId: 'B', confidence: 'confirmed' as const, propertyIds: ['p', 'c2'], potentialDuplicateSavings: 99, potentialDuplicateAshpCost: 99, potentialDuplicateGshpCost: 99 },
    { auditGroupId: 'C', confidence: 'likely' as const, propertyIds: ['l1', 'l2'], potentialDuplicateSavings: 5, potentialDuplicateAshpCost: 6, potentialDuplicateGshpCost: 7 },
    { auditGroupId: 'D', confidence: 'uncertain' as const, propertyIds: ['u1', 'u2'], potentialDuplicateSavings: 100, potentialDuplicateAshpCost: 100, potentialDuplicateGshpCost: 100 },
  ]
  assert.deepEqual(getDisjointOverlapAdjustment(groups), {
    groupCount: 1,
    savings: 10,
    ashpCost: 20,
    gshpCost: 30,
  })
  assert.deepEqual(getDisjointAuditSummaryAdjustment(groups), {
    groupCount: 2,
    savings: 15,
    ashpCost: 26,
    gshpCost: 37,
  })
  assert.deepEqual(getGrossOverlapExposure(groups, 'uncertain'), {
    groupCount: 1,
    savings: 100,
    ashpCost: 100,
    gshpCost: 100,
  })
})

test('derived current-emissions exposure uses property-scoped parent and child values once', () => {
  const groups = [
    { auditGroupId: 'A', confidence: 'confirmed' as const, propertyIds: ['parent', 'child-1', 'child-2'], potentialDuplicateSavings: 10, potentialDuplicateAshpCost: 20, potentialDuplicateGshpCost: 30 },
    { auditGroupId: 'B', confidence: 'likely' as const, propertyIds: ['likely-parent', 'likely-child'], potentialDuplicateSavings: 5, potentialDuplicateAshpCost: 6, potentialDuplicateGshpCost: 7 },
  ]
  const metrics = new Map([
    ['parent', 100],
    ['child-1', 30],
    ['child-2', 50],
    ['likely-parent', 80],
    ['likely-child', 40],
  ])
  assert.equal(getDisjointPropertyMetricExposure(groups, metrics), 80)
})
