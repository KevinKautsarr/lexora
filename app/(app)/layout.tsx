import Image from 'next/image'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import BottomNav from '@/components/BottomNav'
import MobileStatsBar from '@/components/MobileStatsBar'
import { Suspense } from 'react'
import { prisma } from '@/lib/prisma'
import { getSessionUser } from '@/lib/session'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // User login yang belum onboarding diarahkan memilih tingkat dulu.
  // (Tanpa session: biarkan — tiap halaman sudah redirect ke /login sendiri.)
  const sessionUser = await getSessionUser()
  if (sessionUser) {
    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { onboarded: true },
    })
    if (user && !user.onboarded) redirect('/onboarding')
  }

  return (
    <div className="flex min-h-dvh">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:font-semibold focus:text-on-brand"
      >
        Lompat ke konten
      </a>
      <Sidebar />
      {/* Mobile: tanpa offset kiri, BottomNav di bawah. Desktop: offset sidebar.
          min-w-0 wajib: flex item punya min-width:auto, jadi tanpa ini konten
          dengan teks panjang (nama/email) melebarkan halaman melewati layar. */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-56">
        {/* Header hanya di mobile — logo + bar statistik (streak/XP/gems). Di
            desktop logo ada di sidebar kiri dan statistik di sidebar kanan
            Journey, jadi header tak diperlukan. */}
        <header data-app-chrome className="sticky top-0 z-[60] flex h-14 items-center gap-2 border-b border-zinc-800 bg-zinc-900 px-4 sm:px-8 lg:hidden">
          {/* Logo hanya sebagai fallback selagi data user dimuat; setelah itu
              MobileStatsBar mengisi header dengan avatar + statistik. */}
          <Suspense
            fallback={
              <Link href="/learn" aria-label="LEXORA — beranda" className="flex items-center">
                <Image src="/logo-full-transparent.png" alt="" width={40} height={40} priority className="rounded-xl" />
              </Link>
            }
          >
            <MobileStatsBar />
          </Suspense>
        </header>
        {/* pb ekstra di mobile agar konten tidak tertutup BottomNav (56px + safe-area). */}
        <main
          id="main-content"
          className="flex-1 px-4 py-8 pb-24 sm:px-8 lg:pb-8"
        >
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  )
}
