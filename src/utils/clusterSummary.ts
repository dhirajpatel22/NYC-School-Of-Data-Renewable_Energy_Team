export interface ClusterMarkerMetadata {
  propertyId: string
  propertyScore: number | null
}

export interface ClusterMarkerLike {
  options: ClusterMarkerMetadata
}

export interface ClusterSummary {
  uniquePropertyCount: number
  averageScore: number | null
}

export const summarizeClusterMarkers = (markers: Iterable<ClusterMarkerLike>): ClusterSummary => {
  const propertyIds = new Set<string>()
  let scoreTotal = 0
  let scoredPropertyCount = 0

  for (const marker of markers) {
    const { propertyId, propertyScore } = marker.options
    if (propertyIds.has(propertyId)) continue
    propertyIds.add(propertyId)
    if (propertyScore === null || !Number.isFinite(propertyScore)) continue
    scoreTotal += propertyScore
    scoredPropertyCount += 1
  }

  return {
    uniquePropertyCount: propertyIds.size,
    averageScore: scoredPropertyCount === 0 ? null : scoreTotal / scoredPropertyCount,
  }
}

export const clusterColorForAverageScore = (averageScore: number | null): string => {
  if (averageScore === null) return '#667085'
  if (averageScore >= 80) return '#176b4d'
  if (averageScore >= 50) return '#d49b2a'
  return '#b42318'
}
