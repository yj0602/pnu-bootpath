import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const iconPaths = {
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4 4" /></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5m0-8h.01" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof iconPaths;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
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

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "line" | "detour" | "ink" | "caution"; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}

export function PageHeading({ title, large = false, children, actions }: {
  title: string;
  large?: boolean;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <h1 className={large ? "page-title" : undefined}>{title}</h1>
      {children}
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function ModeNav({ route, mode }: { route: "/progress" | "/roadmap"; mode: "manual" | "demo" }) {
  return (
    <nav className="mode-nav" aria-label="기록 선택">
      <Link href={route} aria-current={mode === "manual" ? "page" : undefined}>내 기록</Link>
      <Link href={`${route}?mode=demo`} aria-current={mode === "demo" ? "page" : undefined}>예시</Link>
    </nav>
  );
}

export function Segmented<T extends string>({ legend, name, value, options, onChange }: {
  legend: string;
  name: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{legend}</legend>
      <div>
        {options.map((option) => (
          <label key={option.value}>
            <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Notice({ tone = "caution", children, alert = false }: {
  tone?: "caution" | "danger";
  children: ReactNode;
  alert?: boolean;
}) {
  return <div className={`notice notice--${tone}`} role={alert ? "alert" : undefined}>{children}</div>;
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
