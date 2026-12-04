import { ArrowUpRight, Martini } from 'lucide-react'
import { API_REPO_URL } from '@/lib/monitor/endpoints'

export function SiteHeader({ baseUrl }: { baseUrl: string }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-4">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-secondary" aria-hidden="true">
            <Martini className="size-5" />
          </span>
          <div className="flex flex-col">
            <span className="font-semibold leading-tight">CocktailDB</span>
            <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">API status</span>
          </div>
        </div>
        <nav aria-label="API resources" className="flex items-center gap-1 text-sm">
          <a
            href={`${baseUrl}/swagger/`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            API docs
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
          <a
            href={API_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            GitHub
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </a>
        </nav>
      </div>
    </header>
  )
}
