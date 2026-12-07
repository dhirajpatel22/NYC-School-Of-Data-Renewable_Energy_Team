import type { ReactNode } from 'react'
import Sidebar from './Sidebar'

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell min-h-screen">
      <Sidebar />
      <main className="app-main lg:ml-[248px]">
        {children}
      </main>
    </div>
  )
}
