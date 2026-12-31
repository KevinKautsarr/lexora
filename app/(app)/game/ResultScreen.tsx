'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Crosshair, PartyPopper, RotateCcw, Sparkles, Target, Volume2, Zap } from 'lucide-react'
import Mascot from '@/components/Mascot'
import GoalRewardModal from '@/components/GoalRewardModal'
import { levelForXp } from '@/lib/level'
import type { SubmitScoreResult } from './actions'
import type { WordPair } from './MatchMadness'

// Layar hasil ronde Match Madness — dipisah dari MatchMadness supaya
// orkestrator game tetap fokus pada state permainan. Confetti hidup di sini
// (hanya ada saat layar hasil tampil).

export type SubmitState =
  | { status: 'idle' | 'saving' }
  | { status: 'saved'; result: Extract<SubmitScoreResult, { ok: true }> }
  | { status: 'error'; message: string }

// Jeda sebelum modal hadiah goal muncul: pemain melihat hasil rondenya dulu
// (angka XP selesai menghitung naik), baru hadiah tambahan.
const REWARD_MODAL_DELAY_MS = 1800
const COUNT_UP_MS = 700

// Angka yang menghitung naik dari 0 sekali, lalu diam. Satu momen animasi
// yang jelas, menggantikan kedip tanpa henti. Kalau target berubah (skor lokal
// → XP tersimpan dari server), angka bergerak dari nilai sekarang, tidak
// mulai lagi dari 0. Reduced motion: langsung nilai akhir.
function useCountUp(target: number): number {
  const [value, setValue] = useState(0)
  const valueRef = useRef(0)
  useEffect(() => {
    const apply = (v: number) => {
      valueRef.current = v
      setValue(v)
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = requestAnimationFrame(() => apply(target))
      return () => cancelAnimationFrame(id)
    }
    const from = valueRef.current
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_UP_MS)
      // ease-out kubik: cepat di awal, melambat ke angka akhir
      apply(Math.round(from + (target - from) * (1 - Math.pow(1 - t, 3))))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return value
}

type ConfettiParticle = {
  id: number
  left: string
  delay: string
  color: string
  size: number
  drift: string
  duration: string
}

export default function ResultScreen({
  allMatched,
  isLesson,
  localScore,
  accuracy,
  attempts,
  correctCount,
  totalMatches,
  userXp,
  submit,
  showRewardModal,
  onCloseRewardModal,
  missedPairs,
  onExit,
  onRetry,
}: {
  allMatched: boolean
  isLesson: boolean
  localScore: number
  accuracy: number
  attempts: number
  correctCount: number
  totalMatches: number
  userXp: number
  submit: SubmitState
  showRewardModal: boolean
  onCloseRewardModal: () => void
  /** Pasangan yang sempat salah dipasangkan — daftar "Perlu diulang". */
  missedPairs: WordPair[]
  onExit: () => void
  onRetry: () => void
}) {
  // Partikel confetti di-generate sekali saat mount (layar hasil hanya muncul
  // sesudah game over). useEffect, bukan useMemo — Math.random() tidak boleh
  // dipanggil saat render (react-hooks/purity).
  const [confettiParticles, setConfettiParticles] = useState<ConfettiParticle[]>([])
  useEffect(() => {
    if (!allMatched) return
    // Warna dari token tema, supaya confetti ikut palet & mode gelap.
    const colors = [
      'var(--color-xp-500)',
      'var(--color-brand-500)',
      'var(--color-streak-display)',
      'var(--color-freeze)',
      'var(--color-booster)',
    ]
    const rafId = requestAnimationFrame(() => {
      setConfettiParticles(
        Array.from({ length: 50 }).map((_, i) => ({
          id: i,
          left: `${Math.random() * 100}%`,
          delay: `${Math.random() * 1.5}s`,
          color: colors[Math.floor(Math.random() * colors.length)],
          size: Math.random() * 6 + 5,
          drift: `${Math.random() * 140 - 70}px`,
          duration: `${Math.random() * 1.2 + 1.2}s`,
        })),
      )
    })
    return () => cancelAnimationFrame(rafId)
  }, [allMatched])

  const finalScore = submit.status === 'saved' ? submit.result.score : localScore
  // Angka besar di lesson = XP yang BENAR-BENAR masuk (setelah aturan ulang
  // lesson & booster), bukan skor mentah — supaya cocok dengan total XP.
  const headlineValue =
    isLesson && submit.status === 'saved' ? submit.result.xpGain : finalScore
  const accuracyPct = attempts > 0 ? Math.round(accuracy * 100) : 0
  const saving = submit.status === 'saving'
  const finalXp =
    submit.status === 'saved'
      ? submit.result.totalXp
      : userXp + (isLesson ? (allMatched ? localScore : 0) : 0)
  const currentLevel = levelForXp(finalXp)
  // Naik level hanya dihitung dari XP yang benar-benar tersimpan di server.
  const leveledUp =
    isLesson && submit.status === 'saved' && currentLevel > levelForXp(userXp)
  const shownScore = useCountUp(headlineValue)

  // Modal hadiah goal ditunda sampai pemain sempat melihat skornya.
  const hasRewards = submit.status === 'saved' && submit.result.goalsCompleted.length > 0
  const [rewardReady, setRewardReady] = useState(false)
  useEffect(() => {
    if (!hasRewards) return
    const t = setTimeout(() => setRewardReady(true), REWARD_MODAL_DELAY_MS)
    return () => clearTimeout(t)
  }, [hasRewards])
  // Gagal (waktu habis) atau Latihan: aksi utama mengulang ronde di tempat,
  // Journey jadi aksi kedua. Lesson yang tuntas tetap lanjut ke Journey.
  const retryFirst = !isLesson || !allMatched
  const retryLabel = isLesson ? 'Coba lagi' : 'Latihan lagi'

  return (
    <>
      {/* Modal reward goal harian — muncul SETELAH pemain melihat skornya */}
      {showRewardModal &&
        rewardReady &&
        submit.status === 'saved' &&
        submit.result.goalsCompleted.length > 0 && (
          <GoalRewardModal
            rewards={submit.result.goalsCompleted}
            onClose={onCloseRewardModal}
          />
        )}
      <div className="relative mx-auto flex w-full max-w-sm flex-col items-center gap-4 overflow-hidden rounded-3xl border border-zinc-700 bg-zinc-800/40 p-5 text-center sm:gap-6 sm:p-8 backdrop-blur-md shadow-2xl lg:max-w-lg">
        {/* Confetti overlay */}
        {allMatched && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-50">
            {confettiParticles.map((p) => (
              <div
                key={p.id}
                className="confetti-particle"
                style={{
                  left: p.left,
                  animationDelay: p.delay,
                  animationDuration: p.duration,
                  backgroundColor: p.color,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  '--drift': p.drift,
                } as React.CSSProperties & Record<string, string>}
              />
            ))}
          </div>
        )}

        {/* Mascot Lexi & Header hasil */}
        <div className="flex flex-col items-center gap-2 sm:gap-3">
          <div className="relative flex h-28 w-28 items-center justify-center rounded-3xl bg-zinc-900/60 p-3 shadow-inner sm:h-36 sm:w-36 sm:p-4">
            <Mascot xp={finalXp} mood={allMatched ? 'cheer' : 'sad'} size={96} />
            {allMatched && (
              <span className="absolute -right-2 -top-2 flex h-8 w-8 animate-float-slow items-center justify-center rounded-full bg-brand-600 text-on-brand shadow-md">
                <PartyPopper size={16} aria-hidden />
              </span>
            )}
          </div>
          <h2
            className={`font-display text-2xl font-extrabold tracking-tight sm:text-3xl ${
              allMatched ? 'text-brand-text' : 'text-danger'
            }`}
          >
            {allMatched ? 'Luar Biasa!' : 'Waktu Habis'}
          </h2>
          {leveledUp ? (
            <p
              role="status"
              className="flex items-center gap-1.5 rounded-full bg-xp-400 px-3 py-1 text-sm font-black text-on-xp shadow-sm animate-success-pop"
            >
              <Sparkles size={16} aria-hidden />
              Naik level! Lexi sekarang Level {currentLevel}
            </p>
          ) : (
            <p className="text-xs font-semibold text-zinc-400">Lexi Level {currentLevel}</p>
          )}
        </div>

        {/* Skor utama */}
        <div className="flex flex-col items-center rounded-2xl bg-zinc-900/50 px-6 py-2 sm:py-3 border border-zinc-700/40 min-w-[140px] shadow-sm">
          {isLesson ? (
            <>
              <span className="flex items-center gap-1 text-4xl font-black tabular-nums text-brand-text">
                <Zap size={28} className="text-xp-700" aria-hidden />
                <span aria-hidden>+{shownScore}</span>
                <span className="sr-only">+{headlineValue}</span>
              </span>
              <span className="mt-0.5 text-xs font-black uppercase tracking-wider text-zinc-500">
                XP Diperoleh
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1 text-4xl font-black tabular-nums text-brand-text">
                <Target size={28} className="text-brand-500" aria-hidden />
                <span aria-hidden>{shownScore}</span>
                <span className="sr-only">{headlineValue}</span>
              </span>
              <span className="mt-0.5 text-xs font-black uppercase tracking-wider text-zinc-500">
                Skor Latihan
              </span>
            </>
          )}
        </div>

        {/* Stat tiles: pasangan & akurasi */}
        <dl className="grid w-full grid-cols-2 gap-3">
          <div className="flex flex-col items-center gap-0.5 rounded-2xl border border-zinc-700 bg-zinc-900/40 p-3 shadow-sm sm:gap-1 sm:p-4">
            <Target size={18} className="hidden text-brand-500 sm:block" aria-hidden />
            <dd className="text-lg font-black tabular-nums text-zinc-100">
              {correctCount}/{totalMatches}
            </dd>
            <dt className="text-xs font-bold text-zinc-500">Pasangan</dt>
          </div>
          <div className="flex flex-col items-center gap-0.5 rounded-2xl border border-zinc-700 bg-zinc-900/40 p-3 shadow-sm sm:gap-1 sm:p-4">
            <Crosshair size={18} className="hidden text-brand-500 sm:block" aria-hidden />
            <dd className="text-lg font-black tabular-nums text-zinc-100">{accuracyPct}%</dd>
            <dt className="text-xs font-bold text-zinc-500">Akurasi</dt>
          </div>
        </dl>

        {/* Status simpan — halus, tidak mengganggu */}
        {isLesson && (
          <p className="min-h-[1.25rem] text-xs" aria-live="polite">
            {saving && <span className="text-zinc-500 animate-pulse">Menyimpan skor...</span>}
            {submit.status === 'saved' && (
              <span className="font-semibold text-brand-text">
                Tersimpan · Total XP {submit.result.totalXp.toLocaleString('id-ID')}
                {submit.result.completed && submit.result.xpGain < submit.result.score && (
                  <span className="mt-0.5 block font-normal text-zinc-500 text-xs">
                    Pernah selesai — XP diperoleh 25%
                  </span>
                )}
              </span>
            )}
            {submit.status === 'error' && (
              <span className="font-medium text-danger">{submit.message}</span>
            )}
          </p>
        )}

        {/* Aksi: satu tombol utama (3D), satu sekunder bila perlu. */}
        <div className="flex w-full flex-col gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={retryFirst ? onRetry : onExit}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-brand-800 bg-brand-600 px-6 py-3.5 text-base font-black text-on-brand transition hover:bg-brand-700 sm:py-4 hover:-translate-y-[2px] active:translate-y-[2px] active:border-b-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
          >
            {retryFirst ? (
              <>
                <RotateCcw size={20} aria-hidden />
                {retryLabel}
              </>
            ) : (
              <>
                Lanjut ke Journey
                <ArrowRight size={20} aria-hidden />
              </>
            )}
          </button>
          {retryFirst && (
            <button
              type="button"
              disabled={saving}
              onClick={onExit}
              className="flex min-h-11 w-full items-center justify-center rounded-2xl border-2 border-zinc-700 px-6 py-2.5 text-sm font-black text-zinc-200 transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
            >
              Kembali ke Journey
            </button>
          )}
        </div>

        {/* Di bawah tombol: di HP, aksi utama tetap terlihat tanpa scroll. */}
        {missedPairs.length > 0 && <MissedWords pairs={missedPairs} />}
      </div>
    </>
  )
}

// Daftar kata yang sempat salah, dengan tombol dengar pengucapan (TTS
// browser, sama seperti Kamus). Inilah bagian "belajar" dari layar hasil:
// pemain tahu persis kata mana yang perlu diulang.
function MissedWords({ pairs }: { pairs: WordPair[] }) {
  const [speakingId, setSpeakingId] = useState<string | null>(null)

  function speak(pair: WordPair) {
    try {
      if (!('speechSynthesis' in window)) return
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(pair.english)
      u.lang = 'en-US'
      u.rate = 0.9
      u.onend = () => setSpeakingId((cur) => (cur === pair.id ? null : cur))
      u.onerror = () => setSpeakingId(null)
      setSpeakingId(pair.id)
      window.speechSynthesis.speak(u)
    } catch {
      setSpeakingId(null)
    }
  }

  return (
    <section aria-labelledby="missed-heading" className="w-full text-left">
      <h3 id="missed-heading" className="mb-2 text-sm font-black text-zinc-100">
        Perlu diulang
        <span className="ml-1.5 font-semibold text-zinc-400">({pairs.length} kata)</span>
      </h3>
      <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto">
        {pairs.map((p) => {
          const speaking = speakingId === p.id
          return (
            <li
              key={p.id}
              className="flex items-center gap-3 rounded-xl border border-zinc-700/40 bg-zinc-900/30 px-3 py-1.5"
            >
              <button
                type="button"
                onClick={() => speak(p)}
                aria-label={`Dengar pengucapan ${p.english}`}
                aria-pressed={speaking}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 active:scale-95 cursor-pointer ${
                  speaking
                    ? 'border-brand-600 bg-brand-600 text-on-brand'
                    : 'border-brand-500/25 bg-brand-500/10 text-brand-text hover:bg-brand-500/20'
                }`}
              >
                <Volume2 size={17} aria-hidden />
              </button>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-black leading-tight text-zinc-100">
                  {p.english}
                </span>
                <span className="block truncate text-xs leading-snug text-zinc-400">{p.indonesian}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
