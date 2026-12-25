import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const iconPaths = {
  overview: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 9v12" /></>,
  progress: <><path d="M9 5h11M9 12h11M9 19h11m-17-7 1.5 1.5L7 11M3 5h3M3 19h3" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4m10-4v4M3 11h18m-13 5h3m3 0h2" /></>,
  rail: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16m6-11-3 3 3 3" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  external: <path d="M13 5h6v6m0-6-9 9m7-1v6H5V7h6" />,
  chevron: <path d="m9 6 6 6-6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  settings: <><path d="M4 7h5m5 0h6M4 17h10m5 0h1" /><circle cx="11.5" cy="7" r="2.5" /><circle cx="16.5" cy="17" r="2.5" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
  file: <><path d="M8 3h7l4 4v14H5V3h3Zm6 0v5h5M8 12h8m-8 4h6" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof iconPaths;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      {iconPaths[name]}
    </svg>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "icon";

export function Button({ variant = "secondary", className = "", type = "button", ...props }: ComponentProps<"button"> & {
  variant?: ButtonVariant;
}) {
  return <button type={type} className={`button button--${variant} ${className}`} {...props} />;
}

export function ButtonLink({ variant = "secondary", className = "", ...props }: ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
}) {
  return <Link className={`button button--${variant} ${className}`} {...props} />;
}

export function Badge({ tone = "neutral", children }: {
  tone?: "neutral" | "primary" | "success" | "warning" | "info";
  children: ReactNode;
}) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function PageHeading({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function ModeNav({ route, mode }: { route: "/progress" | "/roadmap"; mode: "manual" | "demo" }) {
  return (
    <nav className="mode-nav" aria-label="기록 선택">
      <Link href={route} aria-current={mode === "manual" ? "page" : undefined}>내 기록</Link>
      <Link href={`${route}?mode=demo`} aria-current={mode === "demo" ? "page" : undefined}>예시 기록</Link>
    </nav>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="empty-state">{children}{action && <div className="empty-action">{action}</div>}</div>;
}

export function Notice({ tone = "info", children, alert = false }: {
  tone?: "info" | "warning" | "danger";
  children: ReactNode;
  alert?: boolean;
}) {
  return <div className={`notice notice--${tone}`} role={alert ? "alert" : undefined}><Icon name="info" /><div>{children}</div></div>;
}

export function SourceDisclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="source-disclosure">
      <summary><Icon name="chevron" />{title}</summary>
      <div className="source-content">{children}</div>
    </details>
  );
}

export function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <div className="skeleton-rows" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-row" key={index}>
          <span className="skeleton-line" /><span className="skeleton-line skeleton-line--short" />
        </div>
      ))}
    </div>
  );
}
