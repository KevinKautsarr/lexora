import Image from 'next/image'
import type { LucideIcon } from 'lucide-react'
import type { AchievementCategory } from '@/lib/achievements'

export type Achievement = {
  id: string
  label: string
  description: string
  icon: LucideIcon
  /** Path medal PNG (mis. '/assets/medal-flame.png'). Kalau ada, dipakai
   *  menggantikan ikon Lucide. */
  medal?: string
  /** Sudah diraih? */
  earned: boolean
  /** Progres menuju milestone (0..1) — untuk yang belum diraih. */
  progress: number
  /** Warna aksen Tailwind (mis. 'orange', 'brand', 'xp'). */
  accent: 'orange' | 'brand' | 'emerald' | 'purple' | 'xp' | 'sky'
}

// Peta kelas warna per aksen — dipisah agar Tailwind bisa mendeteksi kelas
// statis (tak boleh interpolasi dinamis di class string). `icon` untuk ikon
// besar; `chip` = pasangan solid bg-x + text-on-x untuk label "Selesai" (teks
// 12px di atas tint 15% gagal AA untuk beberapa warna).
const ACCENT: Record<
  Achievement['accent'],
  { ring: string; iconBg: string; icon: string; chip: string; bar: string }
> = {
  orange: { ring: 'border-streak/40', iconBg: 'bg-streak/15', icon: 'text-streak', chip: 'bg-streak text-on-streak', bar: 'bg-streak' },
  brand: { ring: 'border-brand-500/40', iconBg: 'bg-brand-500/15', icon: 'text-brand-500', chip: 'bg-brand-700 text-on-brand', bar: 'bg-brand-500' },
  emerald: { ring: 'border-success/40', iconBg: 'bg-success/15', icon: 'text-success', chip: 'bg-success text-on-success', bar: 'bg-success' },
  purple: { ring: 'border-booster/40', iconBg: 'bg-booster/15', icon: 'text-booster', chip: 'bg-booster text-on-booster', bar: 'bg-booster' },
  xp: { ring: 'border-xp-500/40', iconBg: 'bg-xp-500/15', icon: 'text-xp-600', chip: 'bg-xp-500 text-on-xp', bar: 'bg-xp-500' },
  sky: { ring: 'border-freeze/40', iconBg: 'bg-freeze/15', icon: 'text-freeze', chip: 'bg-freeze text-on-freeze', bar: 'bg-freeze' },
}

function Badge({ a }: { a: Achievement }) {
  const c = ACCENT[a.accent]
  const Icon = a.icon
  const pct = Math.round(Math.min(1, a.progress) * 100)
  return (
    <li
      className={`relative flex flex-col gap-2 overflow-hidden rounded-2xl border p-4 transition-colors ${
        a.earned ? `${c.ring} bg-zinc-800/50` : 'border-zinc-700/50 bg-zinc-800/25'
      }`}
    >
      <div className="flex items-center gap-3">
        {a.medal ? (
          // Medal PNG — penuh saat diraih; grayscale & redup saat terkunci.
          <div className="relative h-10 w-10 shrink-0 select-none">
            <Image
              src={a.medal}
              alt=""
              fill
              sizes="40px"
              className={`object-contain transition ${
                a.earned ? 'drop-shadow-sm' : 'opacity-40 grayscale'
              }`}
            />
          </div>
        ) : (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
              a.earned ? `${c.iconBg} ${c.ring}` : 'border-zinc-700/60 bg-zinc-800/40'
            }`}
          >
            <Icon
              size={22}
              aria-hidden
              className={a.earned ? c.icon : 'text-zinc-400'}
              strokeWidth={a.earned ? 2.4 : 2}
            />
          </div>
        )}
        <p className={`min-w-0 text-sm font-black leading-tight ${a.earned ? 'text-zinc-100' : 'text-zinc-400'}`}>
          {a.label}
        </p>
      </div>
      {/* Deskripsi di bawah, selebar kartu — di samping medali hanya tersisa
          ~70px di HP sehingga terpecah jadi 4 baris sempit. */}
      <p className="text-xs leading-snug text-zinc-500">{a.description}</p>

      {a.earned ? (
        <span className={`self-start rounded-full px-2 py-0.5 text-xs font-black uppercase tracking-wide ${c.chip}`}>
          Selesai
        </span>
      ) : (
        <div className="mt-0.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-700/60">
            <div className={`h-full rounded-full ${c.bar} opacity-70`} style={{ width: `${pct}%` }} />
          </div>
          <span className="mt-1 block text-xs font-bold tabular-nums text-zinc-500">{pct}%</span>
        </div>
      )}
    </li>
  )
}

export default function AchievementBadges({ categories }: { categories: AchievementCategory[] }) {
  const all = categories.flatMap((c) => c.items)
  const earned = all.filter((a) => a.earned)

  // Disederhanakan: satu rak "Sudah diraih" (yang membanggakan) + per
  // kategori hanya TARGET BERIKUTNYA (yang memotivasi). Daftar lengkap 38
  // lencana tetap ada di balik "Lihat semua" — tidak lagi dinding kartu.
  return (
    <section aria-label="Pencapaian belajar" className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-lg font-extrabold text-zinc-100">Pencapaian</h2>
        <span className="text-xs font-bold tabular-nums text-zinc-400">
          {earned.length}/{all.length} diraih
        </span>
      </div>

      {earned.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-bold text-zinc-300">Sudah diraih</h3>
          <ul className="flex gap-4 overflow-x-auto pb-2">
            {earned.map((a) => (
              <li key={a.id} className="flex w-20 shrink-0 flex-col items-center gap-1.5 text-center">
                <div className="relative h-14 w-14">
                  {a.medal ? (
                    <Image src={a.medal} alt="" fill sizes="56px" className="object-contain" />
                  ) : (
                    <span className={`flex h-14 w-14 items-center justify-center rounded-full ${ACCENT[a.accent].iconBg}`}>
                      <a.icon size={26} className={ACCENT[a.accent].icon} aria-hidden />
                    </span>
                  )}
                </div>
                <span className="text-xs font-bold leading-tight text-zinc-200">{a.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className="mb-3 text-sm font-bold text-zinc-300">Target berikutnya</h3>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {categories
            .map((cat) => cat.items.find((a) => !a.earned))
            .filter((a): a is Achievement => Boolean(a))
            .map((a) => (
              <Badge key={a.id} a={a} />
            ))}
        </ul>
      </div>

      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center rounded-2xl border border-zinc-700 text-sm font-bold text-zinc-200 transition-colors hover:bg-zinc-800">
          <span className="group-open:hidden">Lihat semua ({all.length})</span>
          <span className="hidden group-open:inline">Sembunyikan</span>
        </summary>
        <div className="mt-5 flex flex-col gap-6">
          {categories.map((cat) => (
            <div key={cat.id}>
              <h4 className="mb-3 flex items-baseline gap-2 text-sm font-bold text-zinc-300">
                {cat.title}
                <span className="text-xs tabular-nums text-zinc-400">
                  {cat.items.filter((a) => a.earned).length}/{cat.items.length}
                </span>
              </h4>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {cat.items.map((a) => (
                  <Badge key={a.id} a={a} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </section>
  )
}
