'use client'

import { useState, useActionState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { deleteAccount, type DeleteAccountState } from './actions'

export default function DeleteAccountForm({
  email,
  hasPassword,
}: {
  email: string
  /** User credential wajib memasukkan password; user Google-only tidak punya. */
  hasPassword: boolean
}) {
  const router = useRouter()
  const [typed, setTyped] = useState('')
  const [state, formAction, pending] = useActionState<DeleteAccountState, FormData>(
    deleteAccount,
    null,
  )

  // Setelah akun terhapus, arahkan ke login (sesi sudah dicabut di server).
  useEffect(() => {
    if (state?.ok) {
      router.push('/login')
      router.refresh()
    }
  }, [state, router])

  const matches = typed.trim().toLowerCase() === email.toLowerCase()

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <p className="text-xs text-zinc-500 leading-relaxed">
        Tindakan ini <span className="font-bold text-danger">permanen</span>. Semua data
        belajar — streak, XP, progres, gems — akan dihapus dan tidak bisa dikembalikan.
      </p>
      <label className="flex flex-col gap-1 text-xs font-bold text-zinc-400">
        Ketik <span className="font-black text-zinc-200">{email}</span> untuk konfirmasi
        <input
          type="text"
          name="confirm"
          autoComplete="off"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={email}
          aria-label="Ketik email untuk konfirmasi hapus akun"
          className="min-h-11 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-zinc-100 focus:border-danger"
        />
      </label>

      {hasPassword && (
        <label className="flex flex-col gap-1 text-xs font-bold text-zinc-400">
          Password akun
          <input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="••••••••"
            aria-label="Password untuk konfirmasi hapus akun"
            className="min-h-11 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-base text-zinc-100 focus:border-danger"
          />
        </label>
      )}

      {state && !state.ok && (
        <p role="status" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={!matches || pending}
        className="self-start min-h-11 rounded-xl border-b-4 border-black/25 bg-danger px-5 py-2.5 text-sm font-black text-on-danger transition-[transform,background-color] hover:brightness-110 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-40 disabled:border-b-4 disabled:active:translate-y-0 cursor-pointer"
      >
        {pending ? 'Menghapus…' : 'Hapus akun permanen'}
      </button>
    </form>
  )
}
