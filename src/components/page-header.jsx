/** The h1 of a page: 24 px on a 32 px line, as tall as the buttons next to it. */
export function PageTitle({ children }) {
  return (
    <h1 className="text-2xl font-semibold tracking-tight break-words">{children}</h1>
  );
}

export function PageHeader({ title, description, children }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <PageTitle>{title}</PageTitle>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
