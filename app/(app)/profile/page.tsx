import { redirect } from 'next/navigation'
import { getCurrentCefrLevel } from '@/lib/cefr'
import { prisma } from '@/lib/prisma'
import { effectiveStreak } from '@/lib/streak'
import { getSessionUser } from '@/lib/session'
import { buildAchievementCategories } from '@/lib/achievements'
import ProfileView from '@/components/profile/ProfileView'


export const metadata = { title: 'Profil' }

export default async function ProfilePage() {
  const sessionUser = await getSessionUser()
  if (!sessionUser) redirect('/login')

  const [user, lessonsCompleted] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: sessionUser.id },
      select: {
        email: true,
        name: true,
        createdAt: true,
        xp: true,
        streak: true,
        lastActivityDate: true,
        streakFreezes: true,
        longestStreak: true,
        startLevelOrder: true,
        division: true,
        goldWins: true,
        gems: true,
      },
    }),
    prisma.lessonProgress.count({
      where: { userId: sessionUser.id, completed: true },
    }),
  ])

  const cefr = await getCurrentCefrLevel(sessionUser.id, user.startLevelOrder)

  // Streak tersimpan bisa basi bila user bolong melebihi freeze-nya.
  const streak = effectiveStreak(user.streak, user.lastActivityDate, user.streakFreezes, new Date())

  const achievementCategories = buildAchievementCategories({
    streak,
    longestStreak: user.longestStreak,
    xp: user.xp,
    gems: user.gems,
    goldWins: user.goldWins,
    lessonsCompleted,
    cefrOrder: cefr?.order ?? 0,
  })

  return <ProfileView user={{ ...user, streak }} cefr={cefr} achievementCategories={achievementCategories} />
}
