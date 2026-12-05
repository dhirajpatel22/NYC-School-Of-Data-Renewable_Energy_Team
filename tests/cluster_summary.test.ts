import assert from 'node:assert/strict'
import test from 'node:test'
import { clusterColorForAverageScore, summarizeClusterMarkers, type ClusterMarkerLike } from '../src/utils/clusterSummary.ts'

const marker = (propertyId: string, propertyScore: number | null): ClusterMarkerLike => ({
  options: { propertyId, propertyScore },
})

test('cluster summary counts unique properties and averages each score only once', () => {
  const summary = summarizeClusterMarkers([
    marker('p1', 90),
    marker('p1', 90),
    marker('p1', 90),
    marker('p2', 50),
  ])
  assert.deepEqual(summary, { uniquePropertyCount: 2, averageScore: 70 })
  assert.equal(clusterColorForAverageScore(summary.averageScore), '#d49b2a')
})

test('cluster score colors honor the 50 and 80 boundary values', () => {
  assert.equal(clusterColorForAverageScore(49.99), '#b42318')
  assert.equal(clusterColorForAverageScore(50), '#d49b2a')
  assert.equal(clusterColorForAverageScore(79.99), '#d49b2a')
  assert.equal(clusterColorForAverageScore(80), '#176b4d')
})

test('properties without scores count toward unique properties but not the average', () => {
  assert.deepEqual(summarizeClusterMarkers([
    marker('p1', null),
    marker('p1', null),
    marker('p2', 80),
  ]), { uniquePropertyCount: 2, averageScore: 80 })
  assert.deepEqual(summarizeClusterMarkers([marker('p1', null)]), {
    uniquePropertyCount: 1,
    averageScore: null,
  })
  assert.equal(clusterColorForAverageScore(null), '#667085')
})

test('cluster statistics update from the geographic markers in the current filtered cluster', () => {
  const markers = [
    marker('p1', 80),
    marker('p1', 80),
    marker('p2', 40),
  ]
  assert.deepEqual(summarizeClusterMarkers(markers), {
    uniquePropertyCount: 2,
    averageScore: 60,
  })
  assert.deepEqual(summarizeClusterMarkers(markers.slice(0, 2)), {
    uniquePropertyCount: 1,
    averageScore: 80,
  })
})
