'use client'

import { useId, useState } from 'react'
import { Eye, EyeOff, type LucideIcon } from 'lucide-react'

// Field form auth: label terlihat, penanda wajib, tombol lihat/sembunyikan
// password, dan pesan error tepat di bawah field (terhubung via aria-describedby).
export default function AuthField({
  label,
  icon: Icon,
  name,
  type = 'text',
  error,
  required = true,
  ...inputProps
}: {
  label: string
  icon: LucideIcon
  name: string
  type?: 'text' | 'email' | 'password'
  error?: string | null
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'name' | 'type' | 'className'>) {
  const id = useId()
  const errorId = `${id}-error`
  const [visible, setVisible] = useState(false)
  const isPassword = type === 'password'

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-bold text-zinc-300">
        {label}
        {required && (
          <span className="ml-0.5 text-danger" aria-hidden>
            *
          </span>
        )}
      </label>
      <div className="relative flex items-center">
        <Icon className="pointer-events-none absolute left-4 text-zinc-400" size={18} aria-hidden />
        <input
          {...inputProps}
          required={required}
          id={id}
          name={name}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`w-full rounded-2xl border bg-zinc-950/60 py-3.5 pl-12 text-base text-zinc-100 placeholder-zinc-400 transition-colors focus:ring-1 focus-visible:outline-none ${
            isPassword ? 'pr-12' : 'pr-4'
          } ${
            error
              ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
              : 'border-zinc-700/60 focus:border-brand-500/80 focus:ring-brand-500/80'
          }`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
            aria-pressed={visible}
            className="absolute right-1 flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-zinc-400 transition-colors hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
          >
            {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  )
}
