export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x=".5" y=".5" width="31" height="31" rx="9" fill="#0a131b" stroke="#22394a" />
      <path d="M9 10l14 3M9 10l5 13M23 13l-9 10" stroke="#00b4f0" strokeWidth="2" strokeLinecap="round" opacity=".75" />
      <circle cx="9" cy="10" r="3.2" fill="#00b4f0" />
      <circle cx="23" cy="13" r="3.2" fill="#ffffff" />
      <circle cx="14" cy="23" r="3.2" fill="#ffffff" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark />
      <span className="font-display font-bold text-[1.3rem] tracking-tight">Untangle</span>
    </span>
  );
}
