export function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl animate-pulse space-y-4 px-4 py-8" aria-busy="true" aria-label="Cargando">
      <div className="h-9 w-48 rounded-lg bg-muted" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 rounded-xl bg-muted" />)}
      </div>
      <div className="h-48 rounded-xl bg-muted" />
    </div>
  );
}

export function StoreSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl animate-pulse px-5" aria-busy="true" aria-label="Cargando">
      <div className="flex flex-col items-center gap-4 py-12">
        <div className="size-20 rounded-full bg-muted" />
        <div className="h-10 w-64 rounded-lg bg-muted" />
        <div className="h-5 w-80 max-w-full rounded bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="aspect-[4/5] rounded-2xl bg-muted" />)}
      </div>
    </div>
  );
}

/** Placeholder de las páginas del panel (título + lista). */
export function ListSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Cargando">
      <div className="h-9 w-48 rounded-lg bg-muted" />
      <div className="h-4 w-72 max-w-full rounded bg-muted" />
      <div className="space-y-2 pt-2">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-16 rounded-xl bg-muted" />)}
      </div>
    </div>
  );
}
