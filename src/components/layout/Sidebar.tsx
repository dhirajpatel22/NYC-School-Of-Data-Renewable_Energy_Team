import { BarChart3, Building2, Gauge, Map, Menu, SlidersHorizontal, X } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useState } from 'react'

const links = [
  { to: '/', label: 'Overview', icon: Gauge },
  { to: '/explorer', label: 'Building Explorer', icon: Map },
  { to: '/prioritization', label: 'Prioritization', icon: BarChart3 },
  { to: '/scenarios', label: 'Investment Scenarios', icon: SlidersHorizontal },
]

export default function Sidebar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const navLinks = location.pathname.startsWith('/buildings/')
    ? [...links.slice(0, 2), { to: location.pathname, label: 'Building Profile', icon: Building2 }, ...links.slice(2)]
    : links
  return (
    <>
      <button className="fixed left-4 top-4 z-[1001] rounded-lg border border-[#e3e9e5] bg-white p-2 text-[#202923] lg:hidden" onClick={() => setOpen(true)} aria-label="Open navigation">
        <Menu size={20} />
      </button>
      {open && <button aria-label="Close navigation overlay" className="fixed inset-0 z-[1000] bg-black/20 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`sidebar fixed inset-y-0 left-0 z-[1002] flex w-[248px] flex-col border-r transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="sidebar-brand flex h-[82px] items-center gap-3 border-b px-5">
          <div className="sidebar-mark"><Building2 size={21} /></div>
          <div>
            <div className="sidebar-name text-sm font-bold leading-tight">NYC Decarbonization</div>
            <div className="sidebar-caption mt-1 text-[10px] font-semibold">INTELLIGENCE</div>
          </div>
          <button className="ml-auto lg:hidden" onClick={() => setOpen(false)} aria-label="Close navigation"><X size={18} /></button>
        </div>
        <nav className="sidebar-nav flex-1 space-y-1">
          {navLinks.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)} className={({ isActive }) => `sidebar-nav-link text-sm font-medium ${isActive ? 'sidebar-nav-link--active' : ''}`}>
              <Icon size={18} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-status m-3 rounded-lg border p-3">
          <div className="sidebar-status-title text-xs font-semibold">Research dataset</div>
          <div className="sidebar-status-copy mt-2 flex items-center gap-2 text-[11px]"><span className="sidebar-status-dot h-2 w-2 rounded-full" /> Consolidated data loaded locally</div>
        </div>
      </aside>
    </>
  )
}
