export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x=".5" y=".5" width="31" height="31" rx="10" fill="#05080b" stroke="#24313b" />
      <path d="M9 10l14 3M9 10l5 13M23 13l-9 10" stroke="#00b4f0" strokeWidth="2" strokeLinecap="round" />
      <circle cx="9" cy="10" r="3.2" fill="#00b4f0" />
      <circle cx="23" cy="13" r="3.2" fill="#fff" />
      <circle cx="14" cy="23" r="3.2" fill="#fff" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark />
      <span className="font-extrabold text-[1.25rem] tracking-[-0.04em]">untangle<span className="sq" /></span>
    </span>
  );
}
