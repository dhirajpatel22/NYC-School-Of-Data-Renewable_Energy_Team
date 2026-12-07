import type { ReactNode } from 'react'

export default function Header({ title, description, actions }: { title: string; description: string; actions?: ReactNode }) {
  return (
    <header className="page-header flex min-h-[84px] items-center justify-between px-5 py-4 lg:px-8">
      <div className="pl-10 lg:pl-0">
        <h1 className="text-xl font-semibold tracking-tight text-[#202923]">{title}</h1>
        <p className="mt-1 text-sm text-[#748078]">{description}</p>
      </div>
      {actions && <div className="hidden items-center gap-2 sm:flex">{actions}</div>}
    </header>
  )
}
