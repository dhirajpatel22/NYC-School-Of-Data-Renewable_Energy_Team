import { AlertCircle, ArrowRight, Building2, DollarSign, Leaf } from 'lucide-react'
import { BarChart, Bar, CartesianGrid, Cell, ResponsiveContainer, ScatterChart, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import nycSkyline from '../assets/nyc-skyline.jpg'
import type { Building, GeographicContextProps } from '../types/building'
import type { OverlapAudit, OverlapContextProps } from '../types/overlap'
import { average, countObserved, formatCompact, formatCurrency, formatNumber, formatScore, getBuildingAddress, sumUniquePropertyMetric } from '../utils/calculations'
import { getHighestRecordConfidence, getDisjointOverlapAdjustment, getDisjointPropertyMetricExposure, getRecordRelationships } from '../utils/overlap'
import { uniqueBinIds } from '../utils/geography'

export default function Overview({
  buildings,
  geographicLoading,
  geographicError,
  propertyBins,
  overlapAudit,
  overlapAuditLoading,
  overlapAuditError,
}: { buildings: Building[] } & GeographicContextProps & OverlapContextProps) {
  const avgScore = average(buildings.map(b => b.score))
  const scoreCount = countObserved(buildings.map(b => b.score))
  const highCount = buildings.filter(b => b.priority === 'High').length
  const emissions = sumUniquePropertyMetric(buildings, b => b.emissionsSaved)
  const emissionsCount = countObserved(buildings.map(b => b.emissionsSaved))
  const currentHeatingEmissions = sumUniquePropertyMetric(buildings, b => b.currentEmissions)
  const investment = sumUniquePropertyMetric(buildings, b => b.netCost)
  const investmentCount = countObserved(buildings.map(b => b.netCost))
  const gshpInvestment = sumUniquePropertyMetric(buildings, b => b.gshpNetCost)
  const propertyIds = new Set(buildings.map(building => building.propertyId))
  const binIds = uniqueBinIds(propertyBins)
  const propertiesWithoutBins = [...propertyIds].filter(propertyId => (propertyBins.get(propertyId)?.length ?? 0) === 0).length
  const overlapRecordCounts = overlapAudit ? countOverlapRecords(propertyIds, overlapAudit) : null
  const auditBaselineMatches = overlapAudit?.auditedDatasetEmissionsTco2e !== null &&
    overlapAudit?.auditedDatasetEmissionsTco2e !== undefined &&
    emissions !== null &&
    Math.abs(emissions - overlapAudit.auditedDatasetEmissionsTco2e) <= 0.02 &&
    overlapAudit.auditedDatasetAshpCost !== null &&
    investment !== null &&
    Math.abs(investment - overlapAudit.auditedDatasetAshpCost) <= 0.02 &&
    overlapAudit.auditedDatasetGshpCost !== null &&
    gshpInvestment !== null &&
    Math.abs(gshpInvestment - overlapAudit.auditedDatasetGshpCost) <= 0.02
  const confirmedAdjustment = overlapAudit?.isComplete ? getDisjointOverlapAdjustment(overlapAudit.groups) : null
  const propertyCurrentEmissions = new Map(buildings.map(building => [building.propertyId, building.currentEmissions]))
  const confirmedCurrentEmissionExposure = overlapAudit?.isComplete
    ? getDisjointPropertyMetricExposure(overlapAudit.groups, propertyCurrentEmissions)
    : null
  const canAdjust = Boolean(overlapAudit?.isComplete && auditBaselineMatches)
  const confirmedTotals = canAdjust && confirmedAdjustment
    ? {
      currentEmissions: currentHeatingEmissions !== null && confirmedCurrentEmissionExposure !== null
        ? currentHeatingEmissions - confirmedCurrentEmissionExposure
        : null,
        savings: emissions !== null && confirmedAdjustment.savings !== null ? emissions - confirmedAdjustment.savings : null,
        ashpCost: investment !== null && confirmedAdjustment.ashpCost !== null ? investment - confirmedAdjustment.ashpCost : null,
        gshpCost: gshpInvestment !== null && confirmedAdjustment.gshpCost !== null ? gshpInvestment - confirmedAdjustment.gshpCost : null,
      }
    : null
  const kpis = [
    { label: 'Assessed properties', value: formatNumber(propertyIds.size), icon: Building2, tone: 'properties' },
    { label: 'BIN-identified buildings', value: geographicLoading || geographicError ? 'Unavailable' : formatNumber(binIds.size), detail: 'Distinct valid BINs from BIN-based geographic rows; proxy count', icon: Building2, tone: 'buildings' },
    { label: 'High-priority properties', value: formatNumber(highCount), icon: Leaf, tone: 'priority' },
    { label: 'Potential annual savings · confirmed-only', value: confirmedTotals ? `${formatCompact(confirmedTotals.savings)} tCO₂e/yr` : 'Unavailable', detail: confirmedTotals ? `Screened across ${emissionsCount.toLocaleString()} assessed properties` : 'Unavailable until the overlap audit and baseline are validated', icon: Leaf, tone: 'savings' },
  ]
  const boroughs = ['Manhattan','Bronx','Brooklyn','Queens','Staten Island'].map(name => ({
    name,
    count: buildings.filter(b => b.borough === name).length,
    average: average(buildings.filter(b => b.borough === name).map(b => b.score)),
    scoreCount: countObserved(buildings.filter(b => b.borough === name).map(b => b.score)),
    emissions: sumUniquePropertyMetric(buildings.filter(b => b.borough === name), b => b.emissionsSaved),
    emissionsCount: countObserved(buildings.filter(b => b.borough === name).map(b => b.emissionsSaved)),
  }))
  const priorityData = ['High','Medium','Low'].map(name => ({ name, count: buildings.filter(b => b.priority === name).length }))
  const scatter = buildings.filter(b => b.netCost !== null && b.emissionsSaved !== null).slice(0, 3000).map(b => ({ cost: b.netCost! / 1000000, savings: b.emissionsSaved! }))
  const top = [...buildings].filter(b => b.score !== null).sort((a,b) => b.score! - a.score!).slice(0,5)

  return (
    <>
      <div className="overview-content space-y-5">
        <section className="overview-hero" aria-labelledby="overview-title">
          <img className="overview-hero-image" src={nycSkyline} alt="New York City and Jersey City skyline viewed from Liberty Island" />
          <div className="overview-hero-content">
            <div className="overview-eyebrow">NEW YORK CITY · BUILDING ELECTRIFICATION</div>
            <h1 id="overview-title" className="mt-3">Citywide Overview</h1>
            <p className="overview-hero-description mt-3">Heat pump adoption opportunities across New York City</p>
            <Link to="/explorer" className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#176b4d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#153d32]">
              Explore buildings <ArrowRight size={15} />
            </Link>
            <p className="overview-photo-credit">
              Skyline: <a href="https://commons.wikimedia.org/wiki/File:New_York_and_Jersey_City_Skyline_Panorama.jpg" target="_blank" rel="noreferrer">Pierre Blaché / Wikimedia Commons</a> · CC0 1.0
            </p>
          </div>
        </section>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map(({ label, value, detail, icon: Icon, tone }) => (
            <div className={`card kpi-card kpi-card--${tone}`} key={label}>
              <div className="flex items-center justify-between gap-3"><span className="text-sm font-medium text-[#748078]">{label}</span><div className={`kpi-icon kpi-icon--${tone}`}><Icon size={18} /></div></div>
              <div className="kpi-value mt-4 text-2xl font-bold">{value}</div>
              {detail && <div className="mt-1 text-xs text-[#748078]">{detail}</div>}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="card p-5 xl:col-span-2">
            <div className="mb-4"><h2 className="font-bold">Average score by borough</h2><p className="text-xs text-[#748078]">Existing final decarbonization score</p></div>
            <div className="h-[250px]"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={boroughs}><CartesianGrid stroke="#edf1ee" vertical={false}/><XAxis dataKey="name" tick={{fontSize:12}}/><YAxis domain={[0,100]} tick={{fontSize:12}} tickFormatter={(value:number)=>value.toFixed(2)}/><Tooltip formatter={(value)=>[formatScore(Number(value)),'Average score']}/><Bar dataKey="average" name="Average score" fill="#176b4d" radius={[5,5,0,0]}/></BarChart>
            </ResponsiveContainer></div>
          </div>
          <div className="card p-5">
            <h2 className="font-bold">Priority distribution</h2>
            <p className="mb-4 text-xs text-[#748078]">Thresholds: High ≥80, Medium ≥50</p>
            <div className="h-[250px]"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={priorityData} layout="vertical"><CartesianGrid stroke="#edf1ee" horizontal={false}/><XAxis type="number" tick={{fontSize:12}}/><YAxis type="category" dataKey="name" tick={{fontSize:12}}/><Tooltip/><Bar dataKey="count" radius={[0,5,5,0]}>{priorityData.map(({ name }) => <Cell key={name} fill={name === 'High' ? '#38b982' : name === 'Medium' ? '#e8b65b' : '#ef817c'} />)}</Bar></BarChart>
            </ResponsiveContainer></div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="card p-5 xl:col-span-2">
            <div className="mb-4"><h2 className="font-bold">Investment versus emissions reduction</h2><p className="text-xs text-[#748078]">Up to 3,000 buildings · cost in millions USD</p></div>
            <div className="h-[260px]"><ResponsiveContainer width="100%" height="100%">
              <ScatterChart><CartesianGrid stroke="#edf1ee"/><XAxis type="number" dataKey="cost" name="Investment" unit="M" tick={{fontSize:11}}/><YAxis type="number" dataKey="savings" name="tCO₂e/yr" tick={{fontSize:11}}/><Tooltip/><Scatter data={scatter} fill="#39a978"/></ScatterChart>
            </ResponsiveContainer></div>
          </div>
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Highest-priority buildings</h2><Link to="/prioritization" className="text-xs font-semibold text-[#176b4d]">View rank <ArrowRight className="inline" size={12}/></Link></div>
            <div className="divide-y divide-[#eef2ef]">
              {top.map((b,i) => (
                <Link key={b.id} to={`/buildings/${encodeURIComponent(b.id)}`} className="flex items-center gap-3 py-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#edf5f1] text-xs font-bold text-[#176b4d]">{i+1}</div>
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{getBuildingAddress(b)}</div><div className="text-xs text-[#748078]">{b.borough || 'Borough unavailable'}</div></div>
                  <div className="text-sm font-bold">{formatScore(b.score)}</div>
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="card p-5">
          <h2 className="font-bold">Borough comparison</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {boroughs.map(b => <div key={b.name} className="rounded-lg bg-[#f8faf8] p-3"><div className="text-xs font-semibold text-[#748078]">{b.name}</div><div className="mt-2 text-lg font-bold">{formatNumber(b.count)}</div><div className="mt-1 text-xs text-[#748078]">{b.average === null ? 'Score unavailable' : `${formatScore(b.average)} avg score`}</div><div className="mt-1 text-xs text-[#748078]">{formatCompact(b.emissions)} tCO₂e/yr</div><div className="mt-1 text-xs text-[#748078]">{b.emissionsCount.toLocaleString()} of {b.count.toLocaleString()} records with savings data · {b.scoreCount.toLocaleString()} with scores</div></div>)}
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-lg border border-[#dfe8e2] bg-[#edf5f1] p-4 text-sm"><DollarSign className="mt-0.5 shrink-0 text-[#176b4d]" size={18}/><span><strong>Modeled investment:</strong> {formatCurrency(investment)} estimated across {investmentCount.toLocaleString()} records with cost data. Costs and emissions reductions are planning estimates, not guaranteed project outcomes.</span></div>
        <section className="card p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 shrink-0 text-[#9a6700]" size={19}/>
            <div className="min-w-0 flex-1">
              <h2 className="font-bold">Parent-child overlap screening</h2>
              <p className="mt-1 text-xs leading-5 text-[#748078]">
                Property IDs are the analytical units. BIN-identified buildings are the distinct valid BINs in BIN-based geographic matches; properties without a valid BIN: {geographicLoading ? 'Loading…' : geographicError ? 'Unavailable' : formatNumber(propertiesWithoutBins)}.
                Confirmed reporting-overlap relationships are screening proxies to reduce potential double-counting, not independently verified electrification project conflicts. Shared BINs or BBLs alone do not create exclusions.
              </p>
            </div>
          </div>
          {overlapAuditError && <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Overlap audit unavailable: {overlapAuditError}. Original scored data and totals remain available; overlap statuses are not inferred.</p>}
          {overlapAudit && !overlapAudit.isComplete && <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Audit completeness could not be verified. Unmatched records are not classified as having no identified overlap.</p>}
          {overlapAudit && overlapAudit.warnings.map(warning => <p role="status" key={warning} className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{warning}</p>)}
          {geographicError && <p role="status" className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">BIN-identified building counts and associated BIN details are unavailable: {geographicError}. Property-level assessment totals remain available.</p>}
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
            {[
              { label: `Confirmed audit-link records${overlapAudit && !overlapAudit.isComplete ? ' (loaded)' : ''}`, value: overlapAuditLoading ? 'Loading…' : formatNumber(overlapRecordCounts?.confirmed ?? null) },
              { label: `Likely audit-link records${overlapAudit && !overlapAudit.isComplete ? ' (loaded)' : ''}`, value: overlapAuditLoading ? 'Loading…' : formatNumber(overlapRecordCounts?.likely ?? null) },
              { label: `Uncertain audit-link records${overlapAudit && !overlapAudit.isComplete ? ' (loaded)' : ''}`, value: overlapAuditLoading ? 'Loading…' : formatNumber(overlapRecordCounts?.uncertain ?? null) },
              { label: 'No identified overlap', value: overlapAuditLoading ? 'Loading…' : formatNumber(overlapRecordCounts?.none ?? null) },
              { label: `Potential parent-child relationships${overlapAudit && !overlapAudit.isComplete ? ' loaded' : ''}`, value: overlapAuditLoading ? 'Loading…' : formatNumber(overlapAudit?.relationships.length ?? null) },
            ].map(metric => (
              <div key={metric.label} className="rounded-lg bg-[#f8faf8] p-3">
                <div className="text-xs leading-4 text-[#748078]">{metric.label}</div>
                <div className="mt-2 text-sm font-bold">{metric.value}</div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg border border-[#dfe6e1] bg-[#f8faf8] p-4 text-sm">
            <div className="font-semibold">Confirmed-only screened aggregate estimates</div>
            <p className="mt-1 text-xs leading-5 text-[#748078]">Confirmed audit groups are made property-disjoint before adjustment, so each property exposure is subtracted at most once. Original totals are retained as a reference; likely and uncertain links remain audit information and are not used in the screen.</p>
            {overlapAudit && !auditBaselineMatches && <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">The current scored-data totals do not match one or more audit-summary baselines. Adjusted totals are withheld.</p>}
            {overlapAudit && !overlapAudit.isComplete && <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Audit completeness could not be verified. Adjusted totals are withheld; loaded relationships are not treated as a complete conflict set.</p>}
            {!overlapAudit && !overlapAuditLoading && <p role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Overlap adjustments are unavailable because the audit failed to load or validate.</p>}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead><tr className="border-b border-[#dfe6e1] text-[#748078]"><th className="py-2 pr-3">Metric</th><th className="py-2 pr-3">Confirmed-only screen</th><th className="py-2">Original unadjusted reference</th></tr></thead>
                <tbody className="divide-y divide-[#e3e9e5]">
                  <tr><th className="py-2 pr-3 font-medium">Potential annual savings</th><td className="py-2 pr-3">{formatNumber(confirmedTotals?.savings ?? null, 2)} tCO₂e/yr</td><td className="py-2">{formatNumber(emissions, 2)} tCO₂e/yr</td></tr>
                  <tr><th className="py-2 pr-3 font-medium">Current heating emissions (derived screen)</th><td className="py-2 pr-3">{formatNumber(confirmedTotals?.currentEmissions ?? null, 2)} tCO₂e/yr</td><td className="py-2">{formatNumber(currentHeatingEmissions, 2)} tCO₂e/yr</td></tr>
                  <tr><th className="py-2 pr-3 font-medium">ASHP net-cost estimate</th><td className="py-2 pr-3">{formatCurrency(confirmedTotals?.ashpCost ?? null)}</td><td className="py-2">{formatCurrency(investment)}</td></tr>
                  <tr><th className="py-2 pr-3 font-medium">GSHP net-cost estimate</th><td className="py-2 pr-3">{formatCurrency(confirmedTotals?.gshpCost ?? null)}</td><td className="py-2">{formatCurrency(gshpInvestment)}</td></tr>
                </tbody>
              </table>
            </div>
            <div className="mt-3 text-xs text-[#748078]">Confirmed disjoint groups used: {formatNumber(confirmedAdjustment?.groupCount ?? null)}. Likely and uncertain classifications remain in audit records and property profiles; they are never subtracted.</div>
            <div className="mt-2 text-xs text-[#748078]">Current-emissions adjustment is derived from the same disjoint groups as min(parent emissions, child emissions sum); it is an estimate, not a separately audited overlap amount.</div>
            {canAdjust && confirmedTotals?.currentEmissions === null && <p role="status" className="mt-2 text-xs text-amber-800">Current-emissions screening is unavailable because at least one group member has no current-emissions value.</p>}
            {overlapAudit?.genericBinReviewRecordCount !== null && overlapAudit?.genericBinReviewRecordCount !== undefined && (
              <p className="mt-2 text-xs text-[#748078]">The dedicated BIN 3000000 review covers {formatNumber(overlapAudit.genericBinReviewRecordCount)} records; that repeated token is not used as proof of overlap.</p>
            )}
          </div>
        </section>
      </div>
    </>
  )
}

function countOverlapRecords(
  propertyIds: Set<string>,
  audit: OverlapAudit,
): { confirmed: number; likely: number; uncertain: number; none: number | null } {
  const counts = { confirmed: 0, likely: 0, uncertain: 0, none: audit.isComplete ? 0 : null }
  for (const propertyId of propertyIds) {
    const confidence = getHighestRecordConfidence(getRecordRelationships(audit, propertyId))
    if (confidence === null) {
      if (counts.none !== null) counts.none += 1
    } else {
      counts[confidence] += 1
    }
  }
  return counts
}
