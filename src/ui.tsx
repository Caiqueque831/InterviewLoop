import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'
import { LoaderCircle, type LucideIcon } from 'lucide-react'

export function Button({ children, icon: Icon, variant = 'secondary', loading, disabled, className, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { icon?: LucideIcon; variant?: 'primary' | 'secondary' | 'quiet'; loading?: boolean }) {
  return <button {...props} className={['ui-button', variant, className].filter(Boolean).join(' ')}
    disabled={disabled || loading} aria-busy={loading || undefined}>
    {loading ? <LoaderCircle className="spinner" aria-hidden="true" /> : Icon && <Icon aria-hidden="true" />}
    {children}
  </button>
}

export function Card({ className, ...props }: ComponentProps<'section'>) {
  return <section {...props} className={['card', className].filter(Boolean).join(' ')} />
}

export function TextInput(props: ComponentProps<'input'>) {
  return <input {...props} />
}

export function Badge({ children, tone }: { children: ReactNode; tone?: 'success' | 'warning' }) {
  return <span className={['status', tone].filter(Boolean).join(' ')}>{children}</span>
}

export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  return <progress className="progress" max={max} value={value} aria-label={label} />
}

export function WorkspaceSkeleton({ label }: { label: string }) {
  return <div className="workspace-skeleton" role="status" aria-label={label}>
    <div className="skeleton-line" />
    <div className="dashboard-metrics">{Array.from({ length: 4 }, (_, index) => <div className="skeleton-tile" key={index} />)}</div>
    <div className="skeleton-panel" />
  </div>
}
