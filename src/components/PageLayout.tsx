import { Link } from "react-router";
import { ChevronRight, Home } from "lucide-react";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function PageLayout({
  children,
  title,
  subtitle,
  breadcrumbs,
  collectionIntro,
}: {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  collectionIntro?: React.ReactNode;
}) {
  return (
    <main className="min-h-[70vh]">
      {/* Header */}
      <div className={`boutique-page-heading border-b border-border${collectionIntro ? " boutique-collection-heading" : ""}`}>
        <div className="mx-auto max-w-container-lg px-4 py-8 sm:px-6 lg:px-8">
          {/* Breadcrumbs */}
          {breadcrumbs && breadcrumbs.length > 0 && (
            <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
              <Link to="/" className="flex items-center hover:text-primary transition-colors">
                <Home className="h-3.5 w-3.5" />
              </Link>
              {breadcrumbs.map((crumb, i) => (
                <span key={i} className="flex min-w-0 items-center gap-1.5">
                  <ChevronRight className="h-3.5 w-3.5" />
                  {crumb.href ? (
                    <Link to={crumb.href} className="hover:text-primary transition-colors">{crumb.label}</Link>
                  ) : (
                    <span className="text-foreground">{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
          )}
          {collectionIntro ?? <>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
            {subtitle && <p className="mt-2 text-muted-foreground max-w-2xl">{subtitle}</p>}
          </>}
        </div>
      </div>

      {/* Content */}
      <div className={`mx-auto max-w-container-lg px-4 sm:px-6 lg:px-8 ${collectionIntro ? "py-5" : "py-8"}`}>
        {children}
      </div>
    </main>
  );
}

export default PageLayout;
