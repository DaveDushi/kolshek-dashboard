import type { ReactNode } from "react";

export interface NavItem {
  label: string;
  hash: string;
  icon?: string;
}

interface LayoutProps {
  currentPage: string;
  navItems: NavItem[];
  children: ReactNode;
}

export function Layout({ currentPage, navItems, children }: LayoutProps) {
  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <nav className="w-56 bg-slate-800 border-l border-slate-700 p-4 flex flex-col gap-1">
        <div className="text-xl font-bold text-blue-400 mb-6 px-3">KolShek</div>
        {navItems.map((item) => (
          <a
            key={item.hash}
            href={`#/${item.hash}`}
            className={`px-3 py-2 rounded-lg text-sm transition-colors ${
              currentPage === item.hash
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:bg-slate-700 hover:text-white"
            }`}
          >
            {item.icon && <span className="ml-2">{item.icon}</span>}
            {item.label}
          </a>
        ))}
      </nav>

      {/* Main content */}
      <main className="flex-1 p-6 overflow-auto">
        {children}
      </main>
    </div>
  );
}
