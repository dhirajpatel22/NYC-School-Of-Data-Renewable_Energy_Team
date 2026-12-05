import { useMemo, useState } from 'react'
import { Download, Search, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import Header from '../components/layout/Header'
import OverlapStatusBadge from '../components/OverlapStatusBadge'
import type { Building, GeographicContextProps } from '../types/building'
import type { OverlapContextProps } from '../types/overlap'
import { formatCurrency, formatNumber, formatScore, getBuildingAddress } from '../utils/calculations'
import { screenConflictRanking } from '../utils/overlap'

export default function Prioritization({
  buildings,
  geographicLoading,
  geographicError,
  propertyBins,
  overlapAudit,
  overlapAuditLoading,
  overlapAuditError,
}: { buildings: Building[] } & GeographicContextProps & OverlapContextProps) {
  const [search, setSearch] = useState('')
  const [borough, setBorough] = useState('')
  const [priority, setPriority] = useState('')
  const [min, setMin] = useState('')
  const [max, setMax] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])

  const boroughs = [...new Set(buildings.map(building => building.borough).filter((value): value is string => !!value))].sort()
  const ranked = useMemo(() => [...buildings]
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    .map((building, index) => ({ building, rank: index + 1 })), [buildings])
  const filteredRanked = useMemo(() => ranked.filter(({ building }) => {
    const bins = propertyBins.get(building.propertyId) ?? []
    const hay = `${getBuildingAddress(building)} ${bins.join(' ')} ${building.bin || ''} ${building.bbl || ''}`.toLowerCase()
    return (!search || hay.includes(search.toLowerCase())) &&
      (!borough || building.borough === borough) &&
      (!priority || building.priority === priority) &&
      (!min || (building.score !== null && building.score >= Number(min))) &&
      (!max || (building.score !== null && building.score <= Number(max)))
  }), [borough, max, min, priority, propertyBins, ranked, search])
  const screening = useMemo(
    () => overlapAudit?.isComplete
      ? screenConflictRanking(ranked.map(row => row.building), overlapAudit)
      : null,
    [overlapAudit, ranked],
  )
  const retainedIds = useMemo(() => new Set(screening?.retained.map(building => building.propertyId) ?? []), [screening])
  const excludedByPropertyId = useMemo(
    () => new Map(screening?.excluded.map(({ record, conflictsWithPropertyId }) => [record.propertyId, conflictsWithPropertyId]) ?? []),
    [screening],
  )
  const screeningUnavailable = screening === null
  const pages = Math.max(1, Math.ceil(filteredRanked.length / 25))
  const currentPage = Math.min(page, pages)
  const rows = filteredRanked.slice((currentPage - 1) * 25, currentPage * 25)
  const displayedRetainedCount = screeningUnavailable
    ? 0
    : filteredRanked.filter(({ building }) => retainedIds.has(building.propertyId)).length
  const displayedExcludedCount = screeningUnavailable ? 0 : filteredRanked.length - displayedRetainedCount

  const toggle = (id: string) => setSelected(current => current.includes(id)
    ? current.filter(value => value !== id)
    : current.length < 3 ? [...current, id] : current)
  const exportCsv = () => {
    const header = ['Rank', 'Address', 'Property ID', 'BIN count', 'BINs', 'BBL', 'Borough', 'Building Type', 'Score', 'Estimated ASHP Investment', 'Potential Savings (tCO₂e/yr)', 'Priority', 'Confirmed-only screening result']
    const body = filteredRanked.map(({ building, rank }) => {
      const bins = propertyBins.get(building.propertyId) ?? []
      const blockingPropertyId = excludedByPropertyId.get(building.propertyId)
      const screeningResult = screeningUnavailable
        ? 'Not screened'
        : blockingPropertyId
          ? `Excluded: confirmed link with property ${blockingPropertyId}`
          : 'Retained'
      return [rank, getBuildingAddress(building), building.propertyId, bins.length, bins.join('; '), building.bbl || '', building.borough || '', building.buildingType || '', building.score?.toFixed(2) ?? '', building.netCost ?? '', building.emissionsSaved ?? '', building.priority || '', screeningResult]
    })
    const csv = [header, ...body].map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'decarbonization-priorities.csv'
    anchor.click()
    URL.revokeObjectURL(url)
  }
  const compared = selected.map(id => buildings.find(building => building.id === id)).filter((building): building is Building => !!building)

  return (
    <>
      <Header title="Prioritization" description="Full property score ranking with confirmed-only overlap screening" actions={<button onClick={exportCsv} className="flex items-center gap-2 rounded-lg border border-[#dfe6e1] bg-white px-3 py-2 text-sm font-semibold"><Download size={15}/>Export CSV</button>} />
      <div className="space-y-5 p-5 lg:p-8">
        <div className="card grid gap-3 p-4 md:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
          <label className="relative"><Search className="absolute left-3 top-2.5 text-[#748078]" size={15}/><input value={search} onChange={event => { setSearch(event.target.value); setPage(1) }} placeholder="Address, BIN, or BBL" className="w-full rounded-lg border border-[#dfe6e1] py-2 pl-9 pr-3 text-sm"/></label>
          <select value={borough} onChange={event => { setBorough(event.target.value); setPage(1) }} className="rounded-lg border border-[#dfe6e1] bg-white p-2 text-sm"><option value="">All boroughs</option>{boroughs.map(value => <option key={value}>{value}</option>)}</select>
          <select value={priority} onChange={event => { setPriority(event.target.value); setPage(1) }} className="rounded-lg border border-[#dfe6e1] bg-white p-2 text-sm"><option value="">All priorities</option><option>High</option><option>Medium</option><option>Low</option></select>
          <input type="number" value={min} onChange={event => { setMin(event.target.value); setPage(1) }} placeholder="Min score" className="rounded-lg border border-[#dfe6e1] p-2 text-sm"/>
          <input type="number" value={max} onChange={event => { setMax(event.target.value); setPage(1) }} placeholder="Max score" className="rounded-lg border border-[#dfe6e1] p-2 text-sm"/>
        </div>
        {screeningUnavailable && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{overlapAuditLoading ? 'Overlap audit is loading.' : `Confirmed-only screening is unavailable${overlapAuditError ? `: ${overlapAuditError}` : ' because the audit is incomplete or invalid.'}`} The full score ranking remains visible and rows are not labeled as screened.</p>}
        {!screeningUnavailable && overlapAuditError && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Overlap audit warning: {overlapAuditError}</p>}
        {geographicError && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">BIN-based geographic lookup is unavailable: {geographicError}. Property identifiers remain available on each Property Profile.</p>}
        {compared.length > 0 && <div className="card p-4"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Property comparison</h2><button onClick={() => setSelected([])} className="text-xs font-semibold text-[#748078]">Clear</button></div><div className="grid gap-3 md:grid-cols-3">{compared.map(building => <div key={building.id} className="relative rounded-lg bg-[#f8faf8] p-3"><button onClick={() => toggle(building.id)} className="absolute right-2 top-2 text-[#748078]" aria-label="Remove"><X size={14}/></button><div className="pr-5 text-sm font-semibold">{getBuildingAddress(building)}</div><div className="mt-2 grid grid-cols-2 gap-2 text-xs"><span className="text-[#748078]">Score</span><b>{formatScore(building.score)}</b><span className="text-[#748078]">ASHP investment</span><b>{formatCurrency(building.netCost)}</b><span className="text-[#748078]">Potential savings</span><b>{building.emissionsSaved === null ? 'N/A' : `${formatNumber(building.emissionsSaved, 1)} tCO₂e/yr`}</b></div><div className="mt-3"><OverlapStatusBadge propertyId={building.propertyId} audit={overlapAudit} loading={overlapAuditLoading}/></div></div>)}</div></div>}
        <div className="card overflow-hidden">
          <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm">
            <thead className="border-b border-[#e3e9e5] bg-[#fafbfa] text-xs text-[#748078]"><tr><th className="p-3">Compare</th><th className="p-3">Rank</th><th className="p-3">Address</th><th className="p-3">Borough</th><th className="p-3">Type</th><th className="p-3">Score</th><th className="p-3">Investment</th><th className="p-3">Savings (tCO₂e/yr)</th></tr></thead>
            <tbody className="divide-y divide-[#eef2ef]">{rows.map(({ building, rank }) => {
              const blockingPropertyId = excludedByPropertyId.get(building.propertyId)
              const blockingProperty = blockingPropertyId
                ? buildings.find(candidate => candidate.propertyId === blockingPropertyId)
                : undefined
              return <tr key={building.id} className="hover:bg-[#fafbfa]">
                <td className="p-3"><input type="checkbox" checked={selected.includes(building.id)} disabled={!selected.includes(building.id) && selected.length >= 3} onChange={() => toggle(building.id)} aria-label={`Compare ${getBuildingAddress(building)}`}/></td>
                <td className="p-3 font-semibold">{rank}</td>
                <td className="max-w-[320px] p-3">
                  <div className="flex items-center gap-2">
                    <Link to={`/buildings/${encodeURIComponent(building.id)}`} className="min-w-0 truncate font-semibold text-[#176b4d]">{getBuildingAddress(building)}</Link>
                    {blockingPropertyId && <span
                      tabIndex={0}
                      title={`Excluded by confirmed-only overlap screening due to a confirmed reporting-overlap relationship with ${blockingProperty ? `${getBuildingAddress(blockingProperty)} (property ${blockingPropertyId})` : `property ${blockingPropertyId}`}.`}
                      className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800"
                    >Overlap excluded</span>}
                  </div>
                </td>
                <td className="p-3">{building.borough || '—'}</td>
                <td className="max-w-[150px] truncate p-3">{building.buildingType || '—'}</td>
                <td className="p-3 font-bold">{formatScore(building.score)}</td>
                <td className="p-3">{formatCurrency(building.netCost)}</td>
                <td className="p-3">{building.emissionsSaved === null ? '—' : `${formatNumber(building.emissionsSaved, 1)} tCO₂e/yr`}</td>
              </tr>
            })}</tbody>
          </table></div>
          <div className="flex items-center justify-between border-t border-[#e3e9e5] px-4 py-3 text-xs"><span>{screeningUnavailable ? 'Screening unavailable · ' : `${displayedRetainedCount.toLocaleString()} retained · ${displayedExcludedCount.toLocaleString()} excluded · `}Showing {filteredRanked.length === 0 ? 0 : (currentPage - 1) * 25 + 1}–{Math.min(currentPage * 25, filteredRanked.length)} of {filteredRanked.length.toLocaleString()} matching properties</span><div className="flex gap-2"><button disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="rounded-md border border-[#dfe6e1] px-3 py-1.5 disabled:opacity-40">Previous</button><span className="px-2 py-1.5">Page {currentPage} of {pages}</span><button disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)} className="rounded-md border border-[#dfe6e1] px-3 py-1.5 disabled:opacity-40">Next</button></div></div>
        </div>
      </div>
    </>
  )
}
