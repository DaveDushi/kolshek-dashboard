import type { PageModule } from "../../module.js";

function EmptyState() {
  return (
    <div className="flex items-center justify-center h-full text-slate-400">
      <div className="text-center">
        <h2 className="text-2xl font-bold mb-2">KolShek</h2>
        <p>No modules installed yet. Run a skill to add functionality.</p>
      </div>
    </div>
  );
}

export function Dashboard({ modules }: { modules: PageModule[] }) {
  const widgets = modules.filter((m) => m.DashboardWidget);

  if (widgets.length === 0) return <EmptyState />;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {widgets.map((m) => (
        <m.DashboardWidget key={m.name} />
      ))}
    </div>
  );
}
