export default function Kapka({ size = 56 }: { size?: number; mood?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-label="StudySpace">
      <rect x="3" y="3" width="42" height="42" rx="12" fill="var(--color-blue)" stroke="var(--color-ink)" strokeWidth="2.5" />
      <path d="M14 25l7 7 13-15" fill="none" stroke="var(--color-paper)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function KapkaSays({ text }: { mood?: string; text: string }) {
  return <p className="says note">{text}</p>
}