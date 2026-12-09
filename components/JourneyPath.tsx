'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, BookA, Check, ChevronDown, Lock, Star } from 'lucide-react'
import { MAX_LESSON_SCORE } from '@/app/(app)/game/scoring'
import { UnitScenery, lexiSide } from '@/components/JourneyScenery'
import Mascot, { type MascotPose } from '@/components/Mascot'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type LessonNode = {
  id: string
  title: string
  order: number
  /** 'completed' | 'unlocked' | 'locked' */
  status: 'completed' | 'unlocked' | 'locked'
  /** Score terbaik user untuk lesson ini (jika ada). */
  bestScore: number | null
  /** Apakah ini node unlocked yang paling pertama (belum completed). */
  isFrontmost: boolean
  /** Apakah ini lesson terakhir dalam unit-nya. */
  isLastInUnit: boolean
}

export type UnitSection = {
  id: string
  title: string
  order: number
  lessons: LessonNode[]
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// 3-cycle zigzag: center → right → left → center → ...
const ZIGZAG_OFFSETS = [0, 60, -60] as const

function getOffset(globalIndex: number): number {
  return ZIGZAG_OFFSETS[globalIndex % ZIGZAG_OFFSETS.length]
}

/** Durasi animasi keluar kartu — unmount ditunda selama ini. */
const CARD_EXIT_MS = 150

// ---------------------------------------------------------------------------
// NodeCard — popover kartu saat node diklik. Muncul DI BAWAH node (mengikuti
// referensi), dengan animasi pop masuk & keluar. Menyatakan status singkat +
// satu aksi jelas (Mulai / Ulas) — "peek before commit".
// ---------------------------------------------------------------------------

function NodeCard({
  lesson,
  closing,
}: {
  lesson: LessonNode
  closing: boolean
}) {
  const isCompleted = lesson.status === 'completed'
  const isLocked = lesson.status === 'locked'
  const isPerfect = isCompleted && lesson.bestScore === MAX_LESSON_SCORE

  return (
    <div
      role="dialog"
      aria-label={lesson.title}
      className={`pointer-events-auto absolute left-1/2 top-[calc(100%+14px)] z-50 w-max min-w-[200px] max-w-[240px] rounded-2xl border border-zinc-700 bg-zinc-800 p-4 text-center shadow-2xl ${
        closing ? 'journey-card-out' : 'journey-card-in'
      }`}
    >
      <p className={`text-sm font-black ${isLocked ? 'text-zinc-400' : 'text-zinc-100'}`}>
        {lesson.title}
      </p>

      {isCompleted ? (
        <p className="mt-1 flex items-center justify-center gap-1 text-xs font-semibold text-brand-text">
          {isPerfect ? <Star size={12} aria-hidden /> : <Check size={12} aria-hidden />}
          {isPerfect ? 'Skor sempurna!' : 'Lesson ini sudah selesai'}
        </p>
      ) : isLocked ? (
        <p className="mt-1 text-xs text-zinc-500">
          Selesaikan lesson sebelumnya untuk membukanya
        </p>
      ) : (
        <p className="mt-1 text-xs text-zinc-400">Siap belajar kata-kata baru?</p>
      )}

      {isLocked ? (
        // Bukan tombol — status. Bentuknya menyerupai tombol Mulai agar model
        // kartunya konsisten, tapi jelas mati (abu-abu, tanpa interaksi).
        <div
          aria-disabled="true"
          className="mt-3 flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border-b-4 border-zinc-700 bg-zinc-700/50 px-4 py-2.5 text-sm font-black text-zinc-500 select-none"
        >
          <Lock size={14} aria-hidden />
          Terkunci
        </div>
      ) : (
        <Link
          href={`/game/${lesson.id}`}
          tabIndex={closing ? -1 : 0}
          className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border-b-4 border-brand-lip bg-brand-600 px-4 py-2.5 text-sm font-black text-on-brand transition hover:bg-brand-700 active:translate-y-0.5 active:border-b-2"
        >
          {isCompleted ? 'Ulas' : 'Mulai'}
          <ArrowRight size={15} aria-hidden />
        </Link>
      )}

      {/* Arrow penunjuk ke node (kartu di bawah → panah menghadap ke atas) */}
      <span className="absolute bottom-full left-1/2 -translate-x-1/2 border-8 border-transparent border-b-zinc-800" />
    </div>
  )
}

// ---------------------------------------------------------------------------
// SingleNode
// ---------------------------------------------------------------------------

type CardState = 'open' | 'closing' | null

function SingleNode({
  lesson,
  offset,
  cardState,
  onToggle,
  unitProgress,
}: {
  lesson: LessonNode
  offset: number
  cardState: CardState
  onToggle: () => void
  /** 0–1: porsi lesson unit ini yang selesai — dipakai cincin node aktif. */
  unitProgress: number
}) {
  // Semua node bisa diklik — node terkunci pun membuka kartu (berisi status
  // "Terkunci" + cara membukanya). Penting untuk mobile: tak ada hover di sana.
  const isLocked = lesson.status === 'locked'
  const isOpen = cardState === 'open'

  // Pilih badge PNG sesuai status lesson. Prioritas: lesson terakhir unit &
  // sudah selesai → trophy; selesai dengan skor sempurna → perfect (bintang);
  // selesai biasa → completed (check); terbuka → active (play); terkunci → locked.
  const isPerfect = lesson.status === 'completed' && lesson.bestScore === MAX_LESSON_SCORE
  const badge = (() => {
    if (lesson.isLastInUnit && lesson.status === 'completed') return '/node-trophy.png'
    if (isPerfect) return '/node-perfect.png'
    switch (lesson.status) {
      case 'completed':
        return '/node-completed.png'
      case 'unlocked':
        return '/node-active.png'
      case 'locked':
      default:
        return '/node-locked.png'
    }
  })()

  // Badge lesson-terakhir yang belum selesai tetap pakai state normalnya
  // (active/locked) supaya user tahu ini masih bisa/tak bisa dimainkan; trophy
  // hanya muncul setelah unit tuntas — memberi rasa "hadiah".

  const isActiveLessonNode = lesson.isFrontmost && lesson.status === 'unlocked'
  // Hierarki ukuran: node yang harus ditekan SEKARANG paling besar (88px,
  // bercincin progres unit); node selesai biasa lebih kecil & tenang (64px)
  // supaya emasnya tidak mengalahkan node aktif; trophy & locked tetap 72px.
  const isPlainCompleted =
    lesson.status === 'completed' && !(lesson.isLastInUnit || isPerfect)
  const size = isActiveLessonNode ? 88 : isPlainCompleted ? 64 : 72
  const nodeClasses = `relative block cursor-pointer select-none transition-transform duration-200 ${
    isLocked ? 'opacity-90 hover:scale-105' : 'hover:scale-110'
  }`

  const nodeImage = (
    <Image
      src={badge}
      alt=""
      width={size}
      height={size}
      className="h-full w-full object-contain drop-shadow-sm"
      priority={isActiveLessonNode}
    />
  )

  return (
    <div
      id={isActiveLessonNode ? 'active-lesson' : undefined}
      data-lesson-id={isActiveLessonNode ? lesson.id : undefined}
      data-lesson-node={lesson.id}
      // transform (offset zigzag) menciptakan stacking context per-node, jadi
      // z-50 di kartu hanya berlaku LOKAL. Saat kartu terbuka, wrapper diangkat
      // di atas semua node lain; node aktif juga selalu diangkat (z-30) supaya
      // chip "MULAI"-nya tidak tertindih banner unit / node tetangga.
      className={`group relative flex justify-center scroll-mt-24 ${
        cardState !== null ? 'z-40' : isActiveLessonNode ? 'z-30' : 'z-0'
      }`}
      style={{ transform: `translateX(${offset}px)` }}
    >
      {/* Cincin progres unit di sekeliling node aktif — penanda "tekan ini"
          yang sekaligus memberi status (berapa lesson unit ini sudah beres). */}
      {isActiveLessonNode && (
        <svg
          className="pointer-events-none absolute left-1/2 top-1/2 -z-10 -translate-x-1/2 -translate-y-1/2 -rotate-90"
          width={116}
          height={116}
          viewBox="0 0 116 116"
          aria-hidden="true"
        >
          <circle cx="58" cy="58" r="52" fill="none" strokeWidth="8" className="stroke-zinc-700" />
          <circle
            cx="58"
            cy="58"
            r="52"
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            className="stroke-brand-500"
            strokeDasharray={`${Math.max(unitProgress, 0.04) * 2 * Math.PI * 52} ${2 * Math.PI * 52}`}
          />
        </svg>
      )}

      {/* Chip "MULAI" mengambang di atas node aktif — penanda persisten
          (kartu popover muncul di bawah, jadi keduanya tak pernah tabrakan). */}
      {isActiveLessonNode && (
        <span
          className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-10 -translate-x-1/2 rounded-full border-b-2 border-brand-lip bg-brand-600 px-3 py-1 text-xs font-black uppercase tracking-wide text-on-brand shadow-md"
          aria-hidden="true"
        >
          Mulai
        </span>
      )}

      {/* Node aktif ("sedang ditempuh") memantul lembat naik-turun untuk
          mengundang klik. Bounce di wrapper (translateY) supaya tidak bentrok
          dengan hover:scale-110 di node (elemen berbeda). Wrapper terpisah dari
          div terluar yang memegang translateX offset zigzag. */}
      <div className={isActiveLessonNode ? 'animate-node-float' : undefined}>
        <button
          type="button"
          onClick={onToggle}
          aria-label={`${lesson.title}, ${
            isLocked
              ? 'terkunci'
              : isActiveLessonNode
                ? 'lesson berikutnya'
                : isPerfect
                  ? 'selesai sempurna'
                  : lesson.status === 'completed'
                    ? 'selesai'
                    : 'terbuka'
          }`}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          className={nodeClasses}
          style={{ width: size, height: size }}
        >
          {nodeImage}
        </button>
      </div>

      {/* Kartu popover saat node diklik — tetap dirender selama animasi
          keluar supaya pop-out terlihat. */}
      {cardState !== null && (
        <NodeCard lesson={lesson} closing={cardState === 'closing'} />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// ConnectorLine — SVG diagonal between two nodes
// ---------------------------------------------------------------------------

const CONTAINER_WIDTH = 280 // px — same as the w-[280px] container
const CONNECTOR_HEIGHT = 40 // px — vertical gap between nodes

// Spacer vertikal antar node. Garis penghubung sengaja dihilangkan (gaya map
// game seperti referensi) — hanya menyisakan jarak agar node tetap berspasi.
function ConnectorLine() {
  return <div className="w-full flex-shrink-0" style={{ height: CONNECTOR_HEIGHT }} aria-hidden />
}

// ---------------------------------------------------------------------------
// UnitBanner
// ---------------------------------------------------------------------------

export type UnitState = 'done' | 'active' | 'locked'

// Lexi menemani tiap unit di samping jalur (seperti karakter di jalur
// Duolingo) — sisi bergantian per unit, sejajar dengan node yang zigzag-nya
// condong ke sisi SEBERANG supaya tidak bertabrakan. Pose mengikuti status
// unit: membaca di unit yang sedang ditempuh, jempol di unit selesai,
// berpikir di unit terkunci.
const LEXI_POSE: Record<UnitState, MascotPose> = {
  active: 'reading',
  done: 'thumbsup',
  locked: 'thinking',
}
const ROW_HEIGHT = 112 // ~tinggi node + spacer antar node

function UnitLexi({
  index,
  state,
  lessonCount,
  startIndex,
  eager,
}: {
  index: number
  state: UnitState
  lessonCount: number
  startIndex: number
  eager: boolean
}) {
  const side = lexiSide(index)
  // Baris pertama yang node-nya condong ke sisi seberang Lexi.
  let row = 0
  for (let i = 0; i < lessonCount; i++) {
    const off = getOffset(startIndex + i)
    if ((side === 'left' && off > 0) || (side === 'right' && off < 0)) {
      row = i
      break
    }
  }
  return (
    <div
      className={`pointer-events-none absolute z-0 ${side === 'left' ? 'left-0' : 'right-0 -scale-x-100'}`}
      style={{ top: 40 + row * ROW_HEIGHT - 8 }}
      aria-hidden="true"
    >
      <Mascot pose={LEXI_POSE[state]} size={92} eager={eager} />
    </div>
  )
}

// Banner unit menempel di bawah header stats selama unit-nya masih di-scroll
// (sticky dibatasi <section> induknya, jadi banner unit berikutnya
// menggantikan yang lama) — seperti banner Bagian/Unit di Duolingo. Menjawab
// "aku di mana?" + status: unit selesai tenang dengan centang, unit terkunci
// redup dengan gembok, unit yang sedang ditempuh penuh warna. Unit selesai/
// terkunci diciutkan; ketuk banner untuk membuka nodenya. Pembungkus sticky
// berlatar zinc-900 + pt-2 menutup celah antara header (3.5rem) dan banner,
// supaya konten tidak terlihat lewat di sela keduanya.
const BANNER_TONE: Record<UnitState, string> = {
  active: 'border-brand-lip bg-brand-600 text-on-brand',
  done: 'border-zinc-700 bg-zinc-800 text-zinc-100',
  locked: 'border-zinc-700/60 bg-zinc-800/50 text-zinc-400',
}

function UnitBanner({
  levelCode,
  order,
  title,
  done,
  total,
  state,
  collapsible,
  expanded,
  onToggle,
}: {
  levelCode?: string
  order: number
  title: string
  done: number
  total: number
  state: UnitState
  collapsible: boolean
  expanded: boolean
  onToggle: () => void
}) {
  const meta = (
    <>
      <h2 className="flex items-center gap-1.5 font-display text-lg font-extrabold leading-snug text-balance">
        {state === 'done' && <Check size={18} strokeWidth={3} className="shrink-0 text-success" aria-hidden />}
        {state === 'locked' && <Lock size={16} className="shrink-0" aria-hidden />}
        {title}
      </h2>
      <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold tabular-nums">
        {levelCode ? `${levelCode} · ` : ''}Unit {order} · {done}/{total} lesson
        {collapsible && (
          <ChevronDown
            size={14}
            aria-hidden
            className={`transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
          />
        )}
      </p>
    </>
  )
  return (
    <div className={`${state === 'active' || expanded ? 'sticky top-[3.5rem] lg:top-0' : ''} z-50 mb-2 w-full bg-zinc-900 pt-2`}>
      <div className={`flex w-full overflow-hidden rounded-2xl border-b-4 shadow-sm ${BANNER_TONE[state]}`}>
        {collapsible ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className="min-w-0 flex-1 px-4 py-3 text-left transition-colors hover:bg-black/5"
          >
            {meta}
          </button>
        ) : (
          <div className="min-w-0 flex-1 px-4 py-3">{meta}</div>
        )}
        <Link
          href="/dictionary"
          aria-label="Buka Kamus"
          className="flex w-14 shrink-0 items-center justify-center border-l border-current/20 transition-colors hover:bg-black/5"
        >
          <BookA size={24} aria-hidden />
        </Link>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// JourneyPath — exported main component
// ---------------------------------------------------------------------------

export default function JourneyPath({
  units,
  levelCode,
}: {
  units: UnitSection[]
  levelCode?: string
}) {
  // Kartu popover: satu terbuka sekaligus. closingId menahan kartu tetap
  // ter-render selama animasi keluar (pop-out) sebelum unmount.
  const [openLessonId, setOpenLessonId] = useState<string | null>(null)
  const [closingLessonId, setClosingLessonId] = useState<string | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Unit selesai/terkunci diciutkan secara default — jalur tak lagi puluhan
  // ribu piksel node yang tak bisa/tak perlu ditekan — KECUALI tetangga
  // langsung unit yang sedang ditempuh (satu di atas = pencapaian terakhir,
  // satu di bawah = tujuan berikutnya). Set ini berisi unit yang user balik
  // manual dari keadaan default-nya (buka yang ciut / ciutkan yang terbuka).
  const [openedUnits, setOpenedUnits] = useState<Set<string>>(() => new Set())
  function toggleUnit(id: string) {
    setOpenedUnits((cur) => {
      const next = new Set(cur)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function closeCard() {
    setOpenLessonId((cur) => {
      if (cur) setClosingLessonId(cur)
      return null
    })
  }

  function toggleCard(lessonId: string) {
    setOpenLessonId((cur) => {
      if (cur === lessonId) {
        setClosingLessonId(cur)
        return null
      }
      // Beralih dari node lain: kartu lama dianimasikan keluar.
      if (cur) setClosingLessonId(cur)
      return lessonId
    })
  }

  // Bersihkan closingId setelah animasi keluar selesai (unmount kartu lama).
  useEffect(() => {
    if (!closingLessonId) return
    if (closeTimer.current) clearTimeout(closeTimer.current)
    closeTimer.current = setTimeout(() => setClosingLessonId(null), CARD_EXIT_MS)
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
    }
  }, [closingLessonId])

  // Klik/tap DI MANA PUN selain node yang kartunya sedang terbuka → tutup.
  // Dicek per-node (data-lesson-node), bukan per-kontainer path — area kosong
  // di antara node juga dihitung "di luar". Esc juga menutup.
  useEffect(() => {
    if (!openLessonId) return
    function onPointerDown(e: PointerEvent) {
      const nodeEl = (e.target as Element | null)?.closest?.('[data-lesson-node]')
      if (!nodeEl || nodeEl.getAttribute('data-lesson-node') !== openLessonId) {
        closeCard()
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') closeCard()
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [openLessonId])

  // Indeks global awal tiap unit untuk zigzag yang menyambung antar unit —
  // dihitung di muka (bukan dimutasi saat render) supaya urutan tetap stabil
  // walau unit diciutkan.
  const unitStarts = units.reduce<number[]>((acc, u, i) => {
    acc.push(i === 0 ? 0 : acc[i - 1] + units[i - 1].lessons.length)
    return acc
  }, [])

  // Unit yang sedang ditempuh = unit pertama yang belum selesai tapi sudah
  // punya lesson terbuka. -1 kalau level ini sudah tuntas / masih terkunci.
  const activeUnitIdx = units.findIndex(
    (u) =>
      u.lessons.some((l) => l.status !== 'completed') &&
      u.lessons.some((l) => l.status !== 'locked'),
  )

  // pb kecil di bawah memberi ruang untuk bounce node terakhir (naik-turun 8px)
  // supaya tidak menabrak header level berikutnya.
  return (
    <div className="flex flex-col gap-6 pb-4">
      {units.map((unit, unitIdx) => {
        const doneCount = unit.lessons.filter((l) => l.status === 'completed').length
        const state: UnitState =
          doneCount === unit.lessons.length
            ? 'done'
            : unit.lessons.every((l) => l.status === 'locked')
              ? 'locked'
              : 'active'
        const collapsible = state !== 'active'
        const openByDefault = activeUnitIdx !== -1 && Math.abs(unitIdx - activeUnitIdx) <= 1
        const expanded = !collapsible || openByDefault !== openedUnits.has(unit.id)
        const unitProgress = unit.lessons.length ? doneCount / unit.lessons.length : 0

        return (
          // overflow-x-CLIP, bukan -hidden: hidden memaksa sumbu Y ikut
          // ter-clip (jadi scroll container), memotong kartu popover node
          // terakhir yang menjorok ke bawah section. clip hanya memotong
          // horizontal (tujuan aslinya: cegah zigzag bikin scroll samping).
          <section
            key={unit.id}
            // Saat kartu popover di unit ini terbuka (atau sedang animasi
            // keluar), seluruh section diangkat di atas banner sticky unit
            // berikutnya (z-50) — kalau tidak, kartu terselip di bawah banner.
            // Tetap di bawah header mobile (z-60).
            className={`flex flex-col items-center gap-0 overflow-x-clip ${
              unit.lessons.some((l) => l.id === openLessonId || l.id === closingLessonId)
                ? 'relative z-[55]'
                : ''
            }`}
          >
            <UnitBanner
              levelCode={levelCode}
              order={unit.order}
              title={unit.title}
              done={doneCount}
              total={unit.lessons.length}
              state={state}
              collapsible={collapsible}
              expanded={expanded}
              onToggle={() => toggleUnit(unit.id)}
            />

            {expanded && (
              <div className="relative w-full">
                <UnitScenery index={unitIdx} />
                <UnitLexi
                  index={unitIdx}
                  state={state}
                  lessonCount={unit.lessons.length}
                  startIndex={unitStarts[unitIdx]}
                  // Unit yang terbuka saat halaman dimuat ada di layar
                  // pertama; Lexi-nya sering jadi LCP.
                  eager={openByDefault}
                />
                {/* Node + connector column, centered. w-full + max-w so it never
                    forces horizontal scroll on narrow phones; caps at 280px.
                    pt-10 memberi ruang untuk chip "MULAI" di atas node pertama. */}
                <div
                  className="relative mx-auto flex w-full flex-col items-center pt-10 pb-4"
                  style={{ maxWidth: CONTAINER_WIDTH }}
                >
                  {unit.lessons.map((lesson, lessonIdx) => {
                    const globalIndex = unitStarts[unitIdx] + lessonIdx
                    const myOffset = getOffset(globalIndex)
                    const nextOffset =
                      lessonIdx < unit.lessons.length - 1
                        ? getOffset(globalIndex + 1)
                        : null

                    const cardState: CardState =
                      openLessonId === lesson.id
                        ? 'open'
                        : closingLessonId === lesson.id
                          ? 'closing'
                          : null

                    return (
                      <div key={lesson.id} className="flex w-full flex-col items-center">
                        <SingleNode
                          lesson={lesson}
                          offset={myOffset}
                          cardState={cardState}
                          onToggle={() => toggleCard(lesson.id)}
                          unitProgress={unitProgress}
                        />

                        {/* Spacer antar node (garis penghubung dihilangkan) */}
                        {nextOffset !== null && <ConnectorLine />}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </section>
        )

      })}
    </div>
  )
}
