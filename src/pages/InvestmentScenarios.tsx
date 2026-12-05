import { useMemo, useState } from 'react'
import { BarChart, Bar, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertCircle, Calculator } from 'lucide-react'
import Header from '../components/layout/Header'
import type { Building } from '../types/building'
import type { OverlapContextProps } from '../types/overlap'
import { average, countObserved, formatCurrency, formatNumber, formatScore, getBuildingAddress, sum } from '../utils/calculations'
import { getConflictAdjacency } from '../utils/overlap'
import { selectScenarioBuildings, type ScenarioStrategy } from '../utils/scenarioSelection'

export default function InvestmentScenarios({
  buildings,
  overlapAudit,
  overlapAuditLoading,
  overlapAuditError,
}: { buildings: Building[] } & OverlapContextProps) {
  const [budget,setBudget]=useState(50_000_000)
  const [borough,setBorough]=useState('')
  const [minScore,setMinScore]=useState(50)
  const [limit,setLimit]=useState(100)
  const boroughs=[...new Set(buildings.map(b=>b.borough).filter((v):v is string=>!!v))].sort()
  const eligibleCost=(b: Building)=>b.netCost!==null&&b.netCost>0&&b.emissionsSaved!==null&&(b.score!==null&&b.score>=minScore)&&(!borough||b.borough===borough)
  const eligible=buildings.filter(eligibleCost)
  const strategies: ScenarioStrategy[]=['Maximum emissions reduction','Cost efficiency','Balanced']
  const screeningUnavailable=!overlapAudit?.isComplete
  const conflictAdjacency=useMemo(
    () => screeningUnavailable || !overlapAudit ? new Map<string,Set<string>>() : getConflictAdjacency(overlapAudit),
    [overlapAudit,screeningUnavailable],
  )
  const results=useMemo(()=>Object.fromEntries(strategies.map(strategy=>{
    const selection=selectScenarioBuildings(buildings,budget,limit,minScore,borough,strategy,conflictAdjacency)
    return [strategy,selection]
  })) as Record<ScenarioStrategy,ReturnType<typeof selectScenarioBuildings>>,[buildings,budget,limit,minScore,borough,conflictAdjacency])

  const selected=results['Maximum emissions reduction'].selected
  const investment=sum(selected.map(b=>b.netCost))
  const savings=sum(selected.map(b=>b.emissionsSaved))
  const invested=investment??0
  const selectedScoreCount=countObserved(selected.map(b=>b.score))
  const selectedCostCount=countObserved(selected.map(b=>b.netCost))
  const selectedSavingsCount=countObserved(selected.map(b=>b.emissionsSaved))
  const score=average(selected.map(b=>b.score))
  const comparison=strategies.map(strategy=>{const rows=results[strategy].selected;const cost=sum(rows.map(b=>b.netCost));const reduction=sum(rows.map(b=>b.emissionsSaved));return {name:strategy,investment:(cost??0)/1000000,reduction}})
  const allocation=[{name:'Selected investment',value:invested/1000000},{name:'Remaining budget',value:Math.max(0,(budget-invested)/1000000)}]
  const boroughChart=['Manhattan','Bronx','Brooklyn','Queens','Staten Island'].map(name=>({name,count:selected.filter(b=>b.borough===name).length,reduction:sum(selected.filter(b=>b.borough===name).map(b=>b.emissionsSaved))}))
  const kpis=[
    {label:'Properties selected',value:formatNumber(selected.length),detail:'Matching the scenario controls'},
    {label:'Estimated ASHP investment',value:formatCurrency(investment),detail:`Based on ${selectedCostCount.toLocaleString()} selected properties with cost data`,fitValue:true},
    {label:'Remaining budget',value:formatCurrency(Math.max(0,budget-invested)),detail:'After estimated selected investment',fitValue:true},
    {label:'Potential annual savings',value:`${formatNumber(savings,1)} tCO₂e/yr`,detail:`Based on ${selectedSavingsCount.toLocaleString()} selected properties`},
    {label:'Average score',value:score===null?'Unavailable':`${formatScore(score)} / 100`,detail:`Based on ${selectedScoreCount.toLocaleString()} selected properties`},
  ]

  return (
    <>
      <Header title="Investment Scenarios" description="Model budget-constrained building electrification strategies" />
      <div className="grid gap-5 p-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:p-8">
        <aside className="card h-fit p-4">
          <div className="mb-4 flex items-center gap-2"><Calculator size={17} className="text-[#176b4d]"/><h2 className="font-bold">Scenario controls</h2></div>
          <label className="block text-xs font-semibold text-[#748078]">Total budget<div className="mt-2 flex items-center gap-2"><input type="range" min="1000000" max="500000000" step="1000000" value={budget} onChange={e=>setBudget(Number(e.target.value))} className="w-full accent-[#176b4d]"/><input type="number" value={budget} onChange={e=>setBudget(Number(e.target.value)||0)} className="w-28 rounded-lg border border-[#dfe6e1] p-2 text-sm"/></div><div className="mt-1 text-sm text-[#202923]">{formatCurrency(budget)}</div></label>
          <div className="mt-4 space-y-3">
            <label className="block text-xs font-semibold text-[#748078]">Borough<select value={borough} onChange={e=>setBorough(e.target.value)} className="mt-1 w-full rounded-lg border border-[#dfe6e1] bg-white p-2 text-sm"><option value="">All boroughs</option>{boroughs.map(v=><option key={v}>{v}</option>)}</select></label>
            <label className="block text-xs font-semibold text-[#748078]">Minimum score<input type="number" min="0" max="100" value={minScore} onChange={e=>setMinScore(Number(e.target.value)||0)} className="mt-1 w-full rounded-lg border border-[#dfe6e1] p-2 text-sm"/></label>
            <label className="block text-xs font-semibold text-[#748078]">Maximum properties<input type="number" min="1" value={limit} onChange={e=>setLimit(Math.max(1,Number(e.target.value)||1))} className="mt-1 w-full rounded-lg border border-[#dfe6e1] p-2 text-sm"/></label>
          </div>
          {eligible.length===0&&<div className="mt-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"><AlertCircle size={16} className="shrink-0"/>No buildings have both cost and emissions-savings fields matching this scenario.</div>}
        </aside>
        <section className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {kpis.map(({label,value,detail,fitValue})=><div className="card min-w-0 [container-type:inline-size] p-4" key={label}><div className="text-xs text-[#748078]">{label}</div><div className={`mt-2 font-bold ${fitValue?'whitespace-nowrap text-[clamp(0.625rem,15cqi,1.125rem)]':'text-lg'}`}>{value}</div><div className="mt-1 text-xs text-[#748078]">{detail}</div></div>)}
          </div>
          {screeningUnavailable && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{overlapAuditLoading ? 'Overlap audit is loading.' : `Confirmed-only screening is unavailable${overlapAuditError ? `: ${overlapAuditError}` : ' because the audit is incomplete or invalid.'}`} The scenario below is not screened and should not be treated as a confirmed-only result.</p>}
          {overlapAudit && !overlapAudit.isComplete && <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Audit completeness could not be verified. Partial audit rows are not used to screen candidates.</p>}
          {overlapAudit?.warnings.map(warning => <p role="status" key={warning} className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">{warning}</p>)}
          <div className="grid gap-5 xl:grid-cols-2">
            <div className="card p-5"><h2 className="font-bold">Budget allocation</h2><div className="h-[230px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={allocation} layout="vertical"><CartesianGrid stroke="#edf1ee" horizontal={false}/><XAxis type="number" tick={{fontSize:11}}/><YAxis type="category" dataKey="name" width={125} tick={{fontSize:11}}/><Tooltip/><Bar dataKey="value" name="Million USD" fill="#176b4d" radius={[0,5,5,0]}/></BarChart></ResponsiveContainer></div></div>
            <div className="card p-5"><h2 className="font-bold">Selected properties by borough</h2><div className="h-[230px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={boroughChart}><CartesianGrid stroke="#edf1ee" vertical={false}/><XAxis dataKey="name" tick={{fontSize:10}}/><YAxis tick={{fontSize:11}}/><Tooltip/><Bar dataKey="count" name="Properties" fill="#39a978" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></div>
          </div>
          <div className="card p-5"><h2 className="font-bold">Strategy comparison</h2><p className="mt-1 text-xs text-[#748078]">Greedy budget-constrained ordering. It does not guarantee the global optimum.</p><div className="mt-4 grid gap-3 md:grid-cols-3">{comparison.map(r=><div key={r.name} className="rounded-lg border border-[#e3e9e5] p-4"><div className="text-sm font-semibold">{r.name}</div><div className="mt-3 text-xs text-[#748078]">Properties</div><div className="text-xl font-bold">{formatNumber(results[r.name].selected.length)}</div><div className="mt-2 text-xs text-[#748078]">Estimated potential savings</div><div className="text-sm font-bold">{formatNumber(r.reduction,1)} tCO₂e/yr</div></div>)}</div></div>
          <div className="card overflow-hidden"><div className="border-b border-[#e3e9e5] px-5 py-4"><h2 className="font-bold">Selected properties · Maximum emissions reduction</h2></div><div className="max-h-[360px] overflow-auto divide-y divide-[#eef2ef]">{selected.slice(0,100).map((b,i)=><div key={`${b.id}-${i}`} className="grid grid-cols-[1fr_auto] items-center px-5 py-3"><div><div className="text-sm font-semibold">{getBuildingAddress(b)}</div><div className="text-xs text-[#748078]">{b.borough||'Borough unavailable'} · Score {formatScore(b.score)} · Property {b.propertyId}</div></div><div className="text-right text-sm"><div className="font-semibold">{formatCurrency(b.netCost)}</div><div className="text-xs text-[#748078]">{b.emissionsSaved===null?'N/A':`${formatNumber(b.emissionsSaved,1)} tCO₂e/yr`}</div></div></div>)}</div></div>
          <div className="rounded-lg border border-[#dfe6e1] bg-white p-4 text-xs text-[#748078]"><strong className="text-[#202923]">Model assumptions:</strong> Selection uses estimated ASHP net cost and potential annual savings from one scored row per property_id. The greedy confirmed-only selector checks each pair against already selected properties, preserves non-conflicting siblings, and never exceeds the budget or property limit.</div>
        </section>
      </div>
    </>
  )
}
