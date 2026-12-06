export default function Kapka({ size = 74 }: { size?: number }) {
  return (
    <svg width={size} height={size * 1.16} viewBox="0 0 74 86" aria-label="Kapka">
      <path d="M37 4C37 4 8 38 8 58a29 29 0 0 0 58 0C66 38 37 4 37 4Z"
        fill="var(--color-blue)" stroke="var(--color-ink)" strokeWidth="2.5" />
      <circle cx="28" cy="56" r="4.5" fill="#fff" stroke="var(--color-ink)" strokeWidth="1.5" />
      <circle cx="46" cy="56" r="4.5" fill="#fff" stroke="var(--color-ink)" strokeWidth="1.5" />
      <circle cx="29" cy="57" r="1.8" fill="var(--color-ink)" />
      <circle cx="47" cy="57" r="1.8" fill="var(--color-ink)" />
      <path d="M29 68q8 7 16 0" fill="none" stroke="var(--color-ink)"
        strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}