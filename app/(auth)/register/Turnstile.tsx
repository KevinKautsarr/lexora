'use client'

import { useEffect, useRef } from 'react'
import Script from 'next/script'

// Widget Cloudflare Turnstile (anti-bot). Dirender eksplisit supaya bisa
// di-reset setelah satu kali pakai — token Turnstile hanya berlaku sekali,
// jadi tiap percobaan daftar yang gagal butuh token baru.

interface TurnstileApi {
  render: (
    el: HTMLElement,
    opts: {
      sitekey: string
      theme?: 'light' | 'dark' | 'auto'
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
    },
  ) => string
  reset: (id?: string) => void
  remove: (id?: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''

export interface TurnstileHandle {
  reset: () => void
}

export default function Turnstile({
  onToken,
  handleRef,
}: {
  onToken: (token: string | null) => void
  handleRef: React.RefObject<TurnstileHandle | null>
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetId = useRef<string | null>(null)
  const onTokenRef = useRef(onToken)
  useEffect(() => {
    onTokenRef.current = onToken
  })

  function renderWidget() {
    const el = containerRef.current
    if (!el || !window.turnstile || widgetId.current !== null) return
    widgetId.current = window.turnstile.render(el, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: 'dark',
      callback: (token) => onTokenRef.current(token),
      'expired-callback': () => onTokenRef.current(null),
      'error-callback': () => onTokenRef.current(null),
    })
  }

  useEffect(() => {
    // Script bisa sudah termuat (navigasi balik ke halaman ini).
    renderWidget()
    handleRef.current = {
      reset: () => {
        onTokenRef.current(null)
        if (widgetId.current !== null) window.turnstile?.reset(widgetId.current)
      },
    }
    return () => {
      handleRef.current = null
      if (widgetId.current !== null) window.turnstile?.remove(widgetId.current)
      widgetId.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderWidget}
      />
      <div ref={containerRef} className="flex min-h-[65px] justify-center" />
    </>
  )
}
