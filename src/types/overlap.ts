export type AuditConfidence = 'confirmed' | 'likely' | 'uncertain'

export interface OverlapRelationship {
  auditGroupId: string
  confidence: AuditConfidence
  rationale: string
  sharedBins: string[]
  sharedBbls: string[]
  parentPropertyId: string
  parentPropertyName: string | null
  parentEmissionsSaved: number | null
  childPropertyId: string
  childPropertyName: string | null
  childEmissionsSaved: number | null
}

export interface OverlapGroup {
  auditGroupId: string
  confidence: AuditConfidence
  propertyIds: string[]
  potentialDuplicateSavings: number | null
  potentialDuplicateAshpCost: number | null
  potentialDuplicateGshpCost: number | null
}

export interface OverlapAudit {
  isComplete: boolean
  relationships: OverlapRelationship[]
  groups: OverlapGroup[]
  relationshipsByPropertyId: ReadonlyMap<string, OverlapRelationship[]>
  auditedDatasetEmissionsTco2e: number | null
  auditedDatasetAshpCost: number | null
  auditedDatasetGshpCost: number | null
  screeningExposureTco2e: number | null
  genericBinReviewRecordCount: number | null
  warnings: string[]
}

export interface OverlapContextProps {
  overlapAudit: OverlapAudit | null
  overlapAuditLoading: boolean
  overlapAuditError: string | null
}
