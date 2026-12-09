type CampoHeaderProps = {
  moduleName: string;
  title: string;
  description: string;
};

export function CampoHeader({ moduleName, title, description }: CampoHeaderProps) {
  return (
    <header className="space-y-2" aria-label="Cabeçalho FKT Campo">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold tracking-widest text-muted-foreground">FKT · CAMPO</span>
        <span aria-hidden="true" className="text-xs text-muted-foreground">·</span>
        <span className="text-xs font-medium text-muted-foreground">{moduleName}</span>
      </div>
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="text-sm text-muted-foreground">{description}</p>
    </header>
  );
}
