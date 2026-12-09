// Avatar inisial — tiap orang terlihat berbeda (warna dari hash nama + huruf
// depan), bukan maskot yang sama untuk semua user. Palet flat dengan pasangan
// teks yang lolos kontras AA di kedua tema; tak bergantung token terang/gelap.
const PALETTE = [
  ['#5b7f56', '#f4faf2'], // sage
  ['#1b6a96', '#f0f9ff'], // laut
  ['#9a3412', '#fff7ed'], // bata
  ['#6d28d9', '#faf5ff'], // ungu
  ['#a16207', '#fffbeb'], // madu
  ['#0f766e', '#f0fdfa'], // teal
  ['#be123c', '#fff1f2'], // delima
] as const

function hashString(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function initials(name: string): string {
  const parts = name.replace(/@.*/, '').trim().split(/[\s._-]+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0][0]
  const second = parts.length > 1 ? parts[parts.length - 1][0] : ''
  return (first + second).toUpperCase()
}

export default function Avatar({
  name,
  size = 80,
  className,
}: {
  name: string
  size?: number
  className?: string
}) {
  const [bg, fg] = PALETTE[hashString(name) % PALETTE.length]
  return (
    <div
      role="img"
      aria-label={`Avatar ${name}`}
      style={{ width: size, height: size, backgroundColor: bg, color: fg, fontSize: Math.round(size * 0.4) }}
      className={`flex shrink-0 select-none items-center justify-center rounded-full font-display font-extrabold leading-none ${className || ''}`}
    >
      <span aria-hidden>{initials(name)}</span>
    </div>
  )
}
