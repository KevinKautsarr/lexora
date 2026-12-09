import { Lock, Dumbbell } from 'lucide-react'
import { redirect } from 'next/navigation'
import { after } from 'next/server'
import { Suspense } from 'react'
import { getLevelsWithUnits } from '@/lib/catalog'
import { prisma } from '@/lib/prisma'
import {
  computeUnlockedLessonIds,
  findNextLessonRef,
  type LessonOrderRef,
} from '@/lib/progress'
import { getSessionUser } from '@/lib/session'
import { effectiveStreak, isGoalMetToday } from '@/lib/streak'
import JourneyPath, { type UnitSection } from '@/components/JourneyPath'
import ScrollToActiveLesson from '@/components/ScrollToActiveLesson'
import ScrollToggleButton from '@/components/ScrollToggleButton'
import UserStats from '@/components/UserStats'
import DailyGoalsCard from '@/components/learn/DailyGoalsCard'
import StreakCard from '@/components/learn/StreakCard'
import NextLessonCard from '@/components/learn/NextLessonCard'
import ReminderBanner from '@/components/learn/ReminderBanner'
import JourneyScenery from '@/components/JourneyScenery'
import EmptyState from '@/components/EmptyState'
import Mascot from '@/components/Mascot'
import { checkAndResetWeeklyLeagueGlobal } from '@/lib/league'
import ResetNotification from '@/components/learn/ResetNotification'


export const metadata = { title: 'Journey' }

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>
}) {
  const sessionUser = await getSessionUser()

  if (!sessionUser) redirect('/login')

  // Reset liga mingguan dijalankan SETELAH respons terkirim (non-blocking) —
  // tidak menahan render halaman. Konsekuensi: pada request pertama tiap minggu,
  // popup promosi/degradasi (ResetNotification) baru muncul di kunjungan
  // berikutnya, karena previousDivision di-set oleh reset ini. Dapat diterima:
  // reset idempoten & hanya sekali per minggu.
  after(async () => {
    await checkAndResetWeeklyLeagueGlobal()
  })

  const { notice } = await searchParams

  const [levels, user] = await Promise.all([
    getLevelsWithUnits(),
    prisma.user.findUnique({
      where: { id: sessionUser.id },
      include: {
        lessonProgress: {
          where: { completed: true },
          select: { lessonId: true, score: true },
        },
      },
    }),
  ])

  const startLevelOrder = user?.startLevelOrder ?? 1

  // Map lessonId → best score
  const bestScoreMap = new Map<string, number | null>()
  for (const p of user?.lessonProgress ?? []) {
    bestScoreMap.set(p.lessonId, p.score ?? null)
  }

  const completedIds = new Set(user?.lessonProgress.map((p) => p.lessonId) ?? [])

  const lessonRefs: LessonOrderRef[] = levels.flatMap((level) =>
    level.units.flatMap((unit) =>
      unit.lessons.map((lesson) => ({
        id: lesson.id,
        order: lesson.order,
        unitOrder: unit.order,
        levelOrder: level.order,
      })),
    ),
  )
  const unlockedIds = computeUnlockedLessonIds(lessonRefs, completedIds, startLevelOrder)

  // Frontmost = lesson berikutnya pada rantai wajib (level >= startLevelOrder).
  const frontmost = findNextLessonRef(lessonRefs, completedIds, startLevelOrder)
  const activeLevelOrder = frontmost?.levelOrder ?? null

  // Pengingat belajar: tampil jika reminder aktif, punya streak berjalan, dan
  // belum belajar hari ini (streak berisiko putus). Syarat waktu (sudah lewat
  // jam) dicek di client karena butuh waktu lokal.
  const now = new Date()
  const streak = user
    ? effectiveStreak(user.streak, user.lastActivityDate, user.streakFreezes, now)
    : 0
  const showReminder =
    !!user?.reminderEnabled &&
    streak > 0 &&
    !isGoalMetToday(user?.lastActivityDate ?? null, now)

  return (
    // items-start supaya aside kanan bisa sticky (bukan di-stretch penuh).
    <div className="flex items-start gap-6 lg:gap-8 relative">
      {user?.previousDivision && (
        <ResetNotification
          previousDivision={user.previousDivision}
          currentDivision={user.division}
        />
      )}
      {/* Auto-scroll ke lesson yang sedang dikerjakan saat halaman dibuka. */}
      <ScrollToActiveLesson />
      {/* Tombol melayang untuk scroll ke pelajaran aktif (fixed positioning). */}
      <ScrollToggleButton />
      {/* ─── Main: Journey Path per Level ─── */}
      <div className="flex min-w-0 flex-1 flex-col gap-10">
        {showReminder && user && (
          <ReminderBanner reminderHour={user.reminderHour} streak={streak} />
        )}
        {notice === 'practice-empty' && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border border-brand-500/30 bg-brand-500/10 px-4 py-3 text-sm text-brand-200"
          >
            <Dumbbell size={18} className="shrink-0 text-brand-400" aria-hidden />
            Latihan Personal butuh minimal satu lesson yang sudah selesai.
            Selesaikan lesson pertamamu di bawah ini, lalu coba lagi!
          </div>
        )}
        {/* Di mobile judul & sapaan disembunyikan (visual saja) supaya jalur
            belajar langsung terlihat di bawah header stats, seperti Duolingo. */}
        <header className="sr-only lg:not-sr-only">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-zinc-100">
            Journey
          </h1>
          <p className="text-sm text-zinc-400 break-words">
            Halo,{' '}
            <span className="font-semibold text-zinc-200">
              {user?.name ?? sessionUser.email}
            </span>{' '}
            — lanjutkan petualanganmu!
          </p>
        </header>

        {levels.length === 0 && (
          <EmptyState
            pose="reading"
            title="Belum ada materi tersedia"
            description="Lexi sedang menyiapkan pelajaran baru. Cek lagi sebentar lagi!"
          />
        )}

        {/* Wrapper relatif untuk latar dekoratif biophilic (di belakang node). */}
        <div className="relative">
          <JourneyScenery />
          <div className="relative z-10 flex flex-col gap-10">
        {levels.map((level) => {
          const isActive = level.order === activeLevelOrder
          const isFreelyOpen = level.order < startLevelOrder
          // Terkunci = belum ada satu pun lesson di level ini yang terbuka.
          // Level aktif & "terbuka bebas" selalu punya lesson unlocked → tidak locked.
          const isLocked = level.units.every((unit) =>
            unit.lessons.every((lesson) => !unlockedIds.has(lesson.id)),
          )

          const unitSections: UnitSection[] = level.units.map((unit) => ({
            id: unit.id,
            title: unit.title,
            order: unit.order,
            lessons: unit.lessons.map((lesson, idx) => {
              const completed = completedIds.has(lesson.id)
              const unlocked = unlockedIds.has(lesson.id)
              return {
                id: lesson.id,
                title: lesson.title,
                order: lesson.order,
                status: completed ? 'completed' : unlocked ? 'unlocked' : 'locked',
                bestScore: bestScoreMap.get(lesson.id) ?? null,
                isFrontmost: lesson.id === frontmost?.id,
                isLastInUnit: idx === unit.lessons.length - 1,
              }
            }),
          }))

          return (
            <section key={level.id} aria-label={`Tingkat ${level.code} — ${level.name}`}>
              {/* Pembatas tingkat — garis + kode CEFR + nama, bukan kartu
                  formulir. Menandai "babak baru" perjalanan di antara banner
                  unit tanpa bersaing dengan banner itu sendiri. */}
              <header
                aria-disabled={isLocked ? 'true' : undefined}
                className="mb-4 flex flex-col items-center gap-1.5 text-center"
              >
                <div className="flex w-full items-center gap-3">
                  <span className="h-px flex-1 bg-zinc-700" aria-hidden />
                  <span
                    className={`flex items-center gap-1 rounded-lg px-2 py-0.5 text-sm font-black ${
                      isActive
                        ? 'bg-brand-600 text-on-brand'
                        : isLocked
                          ? 'bg-zinc-800 text-zinc-400'
                          : 'bg-zinc-800 text-zinc-100'
                    }`}
                  >
                    {isLocked && <Lock size={12} aria-hidden />}
                    {level.code}
                  </span>
                  <h2
                    className={`font-display text-xl font-extrabold ${
                      isLocked ? 'text-zinc-400' : 'text-zinc-100'
                    }`}
                  >
                    {level.name}
                  </h2>
                  <span className="h-px flex-1 bg-zinc-700" aria-hidden />
                </div>
                <p className="text-xs font-semibold text-zinc-400">
                  {isActive
                    ? 'Sedang ditempuh'
                    : isFreelyOpen
                      ? 'Terbuka bebas'
                      : isLocked
                        ? `Selesaikan tingkat sebelumnya untuk membuka ${level.code}`
                        : 'Selesai'}
                </p>
                <p className="hidden max-w-prose text-sm text-zinc-400 text-pretty sm:block">
                  {level.description}
                </p>
              </header>

              {/* Journey diredupkan saat level terkunci — semua node-nya locked. */}
              <div className={isLocked ? 'opacity-60' : undefined}>
                <JourneyPath units={unitSections} levelCode={level.code} />
              </div>
            </section>
          )
        })}
          </div>
        </div>

        {/* Puncak perjalanan — penutup jalur: Lexi wisuda + tujuan akhir (C2).
            Akhir yang tinggi (peak-end), bukan banner promosi generik. */}
        {levels.length > 0 && (
          <div className="flex flex-col items-center gap-2 pb-4 pt-2 text-center">
            <Mascot pose="graduation" size={120} />
            <h2 className="font-display text-xl font-extrabold text-zinc-100">
              Puncak perjalanan: {levels[levels.length - 1].code}
            </h2>
            <p className="max-w-sm text-sm text-zinc-400 text-pretty">
              Setiap unit yang kamu selesaikan membawamu selangkah lebih dekat ke sini.
            </p>
          </div>
        )}
      </div>

      {/* ─── Right Sidebar (hidden < lg) — sticky supaya tetap saat scroll.
          max-h + overflow-y-auto: kalau kartunya lebih tinggi dari layar,
          sidebar scroll sendiri (tidak terpotong di atas). Scrollbar sidebar
          disembunyikan agar rapi. ─── */}
      <aside className="hidden w-72 flex-shrink-0 lg:sticky lg:top-8 lg:flex lg:max-h-[calc(100vh-4rem)] lg:flex-col lg:gap-4 lg:overflow-y-auto lg:pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Suspense fallback={<SidebarCardSkeleton />}>
          <div className="shrink-0">
            <StreakCard />
          </div>
        </Suspense>
        <Suspense fallback={<SidebarCardSkeleton />}>
          <div className="shrink-0">
            <UserStats />
          </div>
        </Suspense>
        <Suspense fallback={<SidebarCardSkeleton />}>
          <div className="shrink-0">
            <NextLessonCard />
          </div>
        </Suspense>
        <Suspense fallback={<SidebarCardSkeleton />}>
          <div className="shrink-0">
            <DailyGoalsCard />
          </div>
        </Suspense>
      </aside>
    </div>
  )
}

// Lightweight skeleton while cards load
function SidebarCardSkeleton() {
  return (
    <div className="h-32 animate-pulse rounded-xl border border-zinc-700/40 bg-zinc-800/40" />
  )
}
