// Module interfaces for the pluggable dashboard architecture.
// Skills drop modules into modules/<name>/ implementing these interfaces.
// The skeleton auto-discovers and namespaces them — skills never edit skeleton files.

export type RouteHandler = (req: Request, url: URL) => Response | Promise<Response>;

export interface RouteModule {
  routes: Array<{
    method: string;
    // Relative pattern, e.g. "/progress" → auto-prefixed to /api/{name}/progress
    pattern: string;
    handler: RouteHandler;
  }>;
}

export interface PageModule {
  name: string;
  navItems: Array<{ label: string; hash: string; icon?: string }>;
  // Pages keyed by sub-hash.
  // Auto-prefixed: "" → #/{name}, "details" → #/{name}/details
  pages: Record<string, () => JSX.Element>;
  // Optional widget rendered on the composite home dashboard.
  DashboardWidget?: () => JSX.Element;
}
