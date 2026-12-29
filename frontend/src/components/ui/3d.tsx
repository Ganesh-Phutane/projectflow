import { useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface Card3DProps {
  children: ReactNode;
  className?: string;
  intensity?: number;
  glow?: boolean;
  onClick?: () => void;
}

/**
 * Interactive 3D perspective card aligned with ProjectFlow's indigo/slate tokens.
 * Tracks pointer position for smooth tilt + specular sheen while preserving flat fallback
 * when prefers-reduced-motion is enabled.
 */
export function Card3D({ children, className, intensity = 7, glow = true, onClick }: Card3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * intensity * 2,
      ry: (px - 0.5) * intensity * 2,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  };

  const onLeave = () => setTilt((t) => ({ ...t, rx: 0, ry: 0, active: false }));

  return (
    <div className="perspective-1000">
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onClick={onClick}
        style={{
          transform: `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateZ(${tilt.active ? 8 : 0}px)`,
        }}
        className={cn(
          'preserve-3d relative rounded-xl border border-border bg-surface shadow-3d transition-transform duration-200 ease-out will-change-transform',
          onClick && 'cursor-pointer',
          className,
        )}
      >
        {glow && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-xl opacity-0 transition-opacity duration-200"
            style={{
              opacity: tilt.active ? 1 : 0,
              background: `radial-gradient(420px circle at ${tilt.gx}% ${tilt.gy}%, rgb(var(--primary) / 0.12), transparent 60%)`,
            }}
          />
        )}
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}

interface StatCube3DProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: ReactNode;
  accent?: 'primary' | 'ok' | 'warn' | 'danger';
  progress?: number;
}

const ACCENT_MAP = {
  primary: 'bg-primary-soft text-primary border-primary/20',
  ok: 'bg-ok-soft text-ok border-ok/20',
  warn: 'bg-warn-soft text-warn border-warn/20',
  danger: 'bg-danger-soft text-danger border-danger/20',
};

/**
 * 3D-layered KPI & capability metric card with elevated icon pedestal and optional progress bar.
 */
export function StatCube3D({ label, value, sublabel, icon, accent = 'primary', progress }: StatCube3DProps) {
  return (
    <Card3D className="p-4" intensity={9}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-fg">{value}</p>
          {sublabel && <p className="mt-0.5 text-xs text-muted">{sublabel}</p>}
        </div>
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border shadow-sm transition-transform duration-200',
            ACCENT_MAP[accent],
          )}
          style={{ transform: 'translateZ(18px)' }}
        >
          {icon}
        </div>
      </div>
      {typeof progress === 'number' && (
        <div className="mt-3">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
            />
          </div>
        </div>
      )}
    </Card3D>
  );
}

interface Stage3DProps {
  badge: string;
  title: string;
  description: string;
  actions?: ReactNode;
  rightVisual?: ReactNode;
}

/**
 * 3D perspective studio header banner with subtle isometric grid floor and floating depth layer.
 */
export function Stage3D({ badge, title, description, actions, rightVisual }: Stage3DProps) {
  return (
    <div className="perspective-1000 relative overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-3d">
      <div
        aria-hidden
        className="grid-3d-floor pointer-events-none absolute -bottom-12 -left-8 -right-8 h-40 opacity-70"
        style={{ transform: 'rotateX(58deg)' }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-primary/10 blur-3xl"
      />
      <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary-soft px-3 py-1 text-xs font-semibold text-primary shadow-sm">
            {badge}
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-fg sm:text-3xl">{title}</h1>
          <p className="text-sm leading-relaxed text-muted">{description}</p>
          {actions && <div className="flex flex-wrap items-center gap-2.5 pt-1">{actions}</div>}
        </div>
        {rightVisual && (
          <div className="preserve-3d shrink-0 animate-float-3d">{rightVisual}</div>
        )}
      </div>
    </div>
  );
}

interface Ring3DProps {
  value: number;
  label: string;
  size?: number;
}

/**
 * 3D depth-layered circular readiness / capability gauge.
 */
export function Ring3D({ value, label, size = 112 }: Ring3DProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div
      className="relative flex flex-col items-center justify-center rounded-2xl border border-border bg-surface/90 p-3 shadow-3d backdrop-blur"
      style={{ width: size + 24 }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(var(--border))"
          strokeWidth="8"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgb(var(--primary))"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold text-fg">{clamped}%</span>
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted">{label}</span>
      </div>
    </div>
  );
}
