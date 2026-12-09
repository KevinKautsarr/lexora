'use client'

import { useState, useTransition } from 'react'
import { Monitor, Smartphone, LogOut } from 'lucide-react'
import { revokeOtherSessions, type ActiveSession } from './actions'

// Ubah user-agent mentah jadi label ramah — pengguna mengenali "Chrome di
// Windows", bukan string UA panjang.
function describeDevice(ua: string | null): { label: string; mobile: boolean } {
  if (!ua) return { label: 'Perangkat tidak dikenal', mobile: false }
  const mobile = /Mobile|Android|iPhone|iPad/i.test(ua)
  // CriOS/FxiOS = Chrome/Firefox versi iOS (UA-nya tidak memuat "Chrome/").
  const browser =
    /Edg\//.test(ua) ? 'Edge'
    : /CriOS\//.test(ua) ? 'Chrome'
    : /FxiOS\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome'
    : /Firefox\//.test(ua) ? 'Firefox'
    : /Safari\//.test(ua) ? 'Safari'
    : 'Browser'
  // iPhone/iPad DULUAN sebelum Mac OS — UA iPhone memuat "like Mac OS X",
  // jadi cek /Mac OS/ lebih dulu salah-label iPhone sebagai macOS.
  const os =
    /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Android/.test(ua) ? 'Android'
    : /Windows/.test(ua) ? 'Windows'
    : /Mac OS|Macintosh/.test(ua) ? 'macOS'
    : /Linux/.test(ua) ? 'Linux'
    : 'perangkat'
  return { label: `${browser} di ${os}`, mobile }
}

function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  )
}

// IP hanya ditampilkan bila informatif. Alamat lokal/kosong (::, ::1,
// 0000:…:0000, 127.x) muncul dari sesi dev/proxy dan cuma membingungkan.
function displayIp(ip: string | null): string | null {
  if (!ip) return null
  if (/^(::1?$|0{1,4}(:0{1,4}){7}$|127\.)/.test(ip)) return null
  return ip
}

export default function SessionsList({
  sessions,
  needsPassword,
}: {
  sessions: ActiveSession[]
  /** User credential wajib konfirmasi password; user Google-only tidak punya password. */
  needsPassword: boolean
}) {
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const otherCount = sessions.filter((s) => !s.isCurrent).length

  function handleRevoke(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setFeedback(null)
    const form = e.currentTarget
    const formData = new FormData(form)
    startTransition(async () => {
      const res = await revokeOtherSessions(formData)
      setFeedback(res)
      if (res?.ok) {
        form.reset()
      }
    })
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2" aria-label="Daftar sesi aktif">
        {sessions.map((s) => {
          const { label, mobile } = describeDevice(s.userAgent)
          const Icon = mobile ? Smartphone : Monitor
          return (
            <li
              key={s.id}
              className="flex items-center gap-3 rounded-2xl border border-zinc-700/60 bg-zinc-900/40 px-4 py-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-500">
                <Icon size={18} aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-bold text-zinc-100">
                  <span className="truncate">{label}</span>
                  {s.isCurrent && (
                    <span className="shrink-0 rounded-full bg-brand-500/15 border border-brand-500/30 px-2 py-0.5 text-xs font-black uppercase tracking-wide text-brand-text">
                      Perangkat ini
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-zinc-500">
                  {displayIp(s.ipAddress) ? `${displayIp(s.ipAddress)} · ` : ''}Masuk{' '}
                  {formatWhen(s.createdAt)}
                </p>
              </div>
            </li>
          )
        })}
      </ul>

      {otherCount > 0 && (
        <form onSubmit={handleRevoke} className="mt-2 flex flex-col gap-3">
          {needsPassword && (
            <label className="flex flex-col gap-1 text-xs font-bold text-zinc-400">
              Password untuk konfirmasi
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                aria-label="Password untuk konfirmasi keluar dari perangkat lain"
                className="min-h-11 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-zinc-100 focus:border-brand-500"
              />
            </label>
          )}

          {feedback && (
            <p
              role={feedback.ok ? 'status' : 'alert'}
              className={`rounded-lg px-3 py-2 text-sm ${
                feedback.ok ? 'bg-brand-100 text-brand-700' : 'bg-danger/10 text-danger'
              }`}
            >
              {feedback.message}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="flex items-center justify-center gap-2 self-start min-h-11 rounded-xl border border-zinc-700 bg-zinc-800/60 px-4 py-2.5 text-sm font-bold text-zinc-300 transition-colors hover:border-danger/40 hover:bg-danger/8 hover:text-danger disabled:opacity-50 cursor-pointer"
          >
            <LogOut size={16} aria-hidden />
            {pending ? 'Mengeluarkan…' : `Keluar dari ${otherCount} perangkat lain`}
          </button>
        </form>
      )}

      {otherCount === 0 && feedback && (
        <p
          role={feedback.ok ? 'status' : 'alert'}
          className={`rounded-lg px-3 py-2 text-sm ${
            feedback.ok ? 'bg-brand-100 text-brand-700' : 'bg-danger/10 text-danger'
          }`}
        >
          {feedback.message}
        </p>
      )}
    </div>
  )
}
