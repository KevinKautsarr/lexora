'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Clock, PartyPopper, RotateCcw, Target, Zap } from 'lucide-react'

interface Card {
  id: string
  text: string
  type: 'en' | 'id'
  matchId: string
}

const INITIAL_CARDS: Card[] = [
  { id: 'id-3', text: 'Senang',   type: 'id', matchId: '3' },
  { id: 'id-1', text: 'Berlari',  type: 'id', matchId: '1' },
  { id: 'id-4', text: 'Sekolah',  type: 'id', matchId: '4' },
  { id: 'id-2', text: 'Buku',     type: 'id', matchId: '2' },
  { id: 'en-1', text: 'Run',      type: 'en', matchId: '1' },
  { id: 'en-2', text: 'Book',     type: 'en', matchId: '2' },
  { id: 'en-3', text: 'Happy',    type: 'en', matchId: '3' },
  { id: 'en-4', text: 'School',   type: 'en', matchId: '4' },
]

const TOTAL_PAIRS = INITIAL_CARDS.length / 2
const GAME_DURATION = 60

// Base card class — mirrors real MatchMadness
const BASE =
  'flex min-h-[3.2rem] w-full items-center justify-center rounded-2xl border-2 border-b-4 px-3 py-2.5 text-sm font-black transition duration-150 select-none shadow-sm text-center break-words'

function cardClass(
  isMatched: boolean,
  isWrong: boolean,
  isSuccess: boolean,
  isSelected: boolean,
) {
  if (isMatched)  return `${BASE} invisible pointer-events-none`
  if (isSuccess)  return `${BASE} border-success bg-success/10 text-success border-b-2 translate-y-[2px]`
  if (isWrong)    return `${BASE} border-danger bg-danger/10 text-danger border-b-2 translate-y-[2px] animate-shake`
  if (isSelected) return `${BASE} border-brand-500 bg-brand-500/10 text-brand-700 border-b-2 translate-y-[2px]`
  return `${BASE} border-zinc-700 bg-zinc-800 text-zinc-100 hover:border-brand-500/60 hover:-translate-y-[2px] active:translate-y-[2px] active:border-b-2 cursor-pointer`
}

export default function MatchSimulation({ isLoggedIn = false }: { isLoggedIn?: boolean }) {
  const [selectedLeft, setSelectedLeft]   = useState<string | null>(null)
  const [selectedRight, setSelectedRight] = useState<string | null>(null)
  const [matchedIds, setMatchedIds]       = useState<Set<string>>(new Set())
  const [wrongPair, setWrongPair]         = useState<{ left: string; right: string } | null>(null)
  const [successIds, setSuccessIds]       = useState<Set<string>>(new Set())
  const [score, setScore]                 = useState(0)
  const [timeLeft, setTimeLeft]           = useState(GAME_DURATION)
  const [started, setStarted]             = useState(false)

  const leftCards  = INITIAL_CARDS.filter((c) => c.type === 'id')
  const rightCards = INITIAL_CARDS.filter((c) => c.type === 'en')

  const allMatched = matchedIds.size === TOTAL_PAIRS
  const gameOver   = allMatched || timeLeft === 0

  // Timer
  useEffect(() => {
    if (!started || gameOver) return
    const id = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000)
    return () => clearInterval(id)
  }, [started, gameOver])

  // Wrong pair reset
  useEffect(() => {
    if (!wrongPair) return
    const id = setTimeout(() => {
      setWrongPair(null)
      setSelectedLeft(null)
      setSelectedRight(null)
    }, 600)
    return () => clearTimeout(id)
  }, [wrongPair])

  // Evaluasi dipanggil langsung dari handler klik (bukan effect yang bereaksi
  // pada state pilihan) — menyamai pola MatchMadness asli, dan menghindari
  // setState sinkron di effect body.
  function evaluate(leftId: string, rightId: string) {
    const left  = leftCards.find((c) => c.id === leftId)!
    const right = rightCards.find((c) => c.id === rightId)!
    if (left.matchId === right.matchId) {
      setMatchedIds((prev) => new Set(prev).add(left.matchId))
      setSuccessIds((prev) => new Set(prev).add(left.id).add(right.id))
      setScore((s) => s + 20)
      setTimeout(() => {
        setSuccessIds((prev) => {
          const n = new Set(prev); n.delete(left.id); n.delete(right.id); return n
        })
      }, 500)
      setSelectedLeft(null)
      setSelectedRight(null)
    } else {
      setWrongPair({ left: leftId, right: rightId })
    }
  }

  const handleReset = () => {
    setMatchedIds(new Set()); setSelectedLeft(null); setSelectedRight(null)
    setWrongPair(null); setSuccessIds(new Set()); setScore(0)
    setTimeLeft(GAME_DURATION); setStarted(false)
  }

  const handleLeftClick = (id: string) => {
    if (gameOver || wrongPair) return
    if (!started) setStarted(true)
    setSelectedLeft(id)
    if (selectedRight) evaluate(id, selectedRight)
  }

  const handleRightClick = (id: string) => {
    if (gameOver || wrongPair) return
    if (!started) setStarted(true)
    setSelectedRight(id)
    if (selectedLeft) evaluate(selectedLeft, id)
  }

  return (
    <div className="w-full max-w-md rounded-3xl border border-zinc-700/60 bg-zinc-800/80 p-5 shadow-xl backdrop-blur-md">
      <style>{`
        @keyframes shake {
          0%,100% { transform: translateX(0); }
          20%,60%  { transform: translateX(-6px); }
          40%,80%  { transform: translateX(6px); }
        }
        .animate-shake { animation: shake 0.3s cubic-bezier(.36,.07,.19,.97) both; }
      `}</style>

      {/* Header — matches real game */}
      <div className="mb-3 flex items-center justify-between">
        <p className="text-base font-black text-zinc-100 flex items-center gap-1.5">
          <Zap size={16} className="text-brand-500" aria-hidden />
          Match Madness
        </p>
        <div
          className={`flex items-center gap-1.5 rounded-2xl px-3 py-1 font-mono text-sm font-black tabular-nums border transition ${
            timeLeft <= 10
              ? 'bg-danger/20 text-danger border-danger animate-pulse'
              : 'bg-zinc-800 border-zinc-700 text-zinc-300'
          }`}
        >
          <span className={timeLeft <= 10 ? 'animate-pulse' : ''}>⏱️</span>
          {timeLeft}s
        </div>
      </div>

      {/* Progress bar */}
      <div className="relative mb-4 h-3 w-full overflow-hidden rounded-full border border-zinc-700 bg-zinc-900/60 p-[2px]">
        <div
          className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${
            timeLeft <= 10
              ? 'bg-danger animate-pulse'
              : timeLeft <= 25
              ? 'bg-xp-400'
              : 'bg-gradient-to-r from-brand-400 to-brand-500'
          }`}
          style={{ width: `${(timeLeft / GAME_DURATION) * 100}%` }}
        />
      </div>

      {gameOver ? (
        /* Result screen */
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <div className={`flex h-14 w-14 items-center justify-center rounded-full text-2xl ${
            allMatched ? 'bg-brand-500/20' : 'bg-danger/20'
          }`}>
            {allMatched ? <PartyPopper size={22} className="text-brand-text" aria-hidden /> : <Clock size={22} className="text-danger" aria-hidden />}
          </div>
          <div>
            <p className={`text-lg font-black ${allMatched ? 'text-brand-text' : 'text-danger'}`}>
              {allMatched ? 'Luar Biasa!' : 'Waktu Habis'}
            </p>
            <div className="mt-2 flex items-center justify-center gap-3">
              <div className="flex flex-col items-center rounded-2xl bg-zinc-900/50 px-4 py-2 border border-zinc-700">
                <span className="flex items-center gap-1 text-xl font-black text-brand-text">
                  <Zap size={16} /> +{score}
                </span>
                <span className="text-xs font-bold text-zinc-500 uppercase">XP</span>
              </div>
              <div className="flex flex-col items-center rounded-2xl bg-zinc-900/50 px-4 py-2 border border-zinc-700">
                <span className="flex items-center gap-1 text-xl font-black text-zinc-100">
                  <Target size={16} className="text-brand-500" /> {matchedIds.size}/{TOTAL_PAIRS}
                </span>
                <span className="text-xs font-bold text-zinc-500 uppercase">Pasangan</span>
              </div>
            </div>
          </div>
          {/* Momen paling tepat untuk mengajak daftar: pemain baru saja
              merasakan game-nya. Ajakan utama ke aplikasi, ulang jadi sekunder. */}
          <p className="max-w-xs text-sm text-zinc-300 text-pretty">
            {isLoggedIn
              ? 'Lanjutkan di Journey untuk ronde dengan kata baru.'
              : 'Daftar gratis supaya XP dan streak-mu tersimpan, lalu main ronde berikutnya dengan kata baru.'}
          </p>
          <div className="flex w-full flex-col gap-2">
            <Link
              href={isLoggedIn ? '/learn' : '/register'}
              className="flex min-h-11 w-full items-center justify-center rounded-2xl border-b-4 border-brand-lip bg-brand-600 px-5 py-3 text-sm font-black text-on-brand transition hover:bg-brand-700 active:translate-y-0.5 active:border-b-2"
            >
              {isLoggedIn ? 'Lanjut belajar' : 'Mulai belajar gratis'}
            </Link>
            <button
              type="button"
              onClick={handleReset}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border-2 border-zinc-700 px-5 py-2.5 text-sm font-black text-zinc-200 transition hover:bg-zinc-800 cursor-pointer"
            >
              <RotateCcw size={14} aria-hidden /> Main lagi
            </button>
          </div>
        </div>
      ) : (
        <>
          {!started && (
            <div className="mb-3 rounded-2xl border border-brand-500/30 bg-brand-500/10 px-3 py-2 text-center text-xs font-black text-brand-text">
              Ketuk kartu mana saja untuk mulai
            </div>
          )}

          {/* Card grid — same 2-col layout as real game */}
          <div className="grid grid-cols-2 gap-2.5">
            {/* Left: Indonesian */}
            <div className="flex flex-col gap-2">
              {leftCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  disabled={matchedIds.has(card.matchId)}
                  onClick={() => handleLeftClick(card.id)}
                  className={cardClass(
                    matchedIds.has(card.matchId),
                    wrongPair?.left === card.id,
                    successIds.has(card.id),
                    selectedLeft === card.id,
                  )}
                >
                  {card.text}
                </button>
              ))}
            </div>

            {/* Right: English */}
            <div className="flex flex-col gap-2">
              {rightCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  disabled={matchedIds.has(card.matchId)}
                  onClick={() => handleRightClick(card.id)}
                  className={cardClass(
                    matchedIds.has(card.matchId),
                    wrongPair?.right === card.id,
                    successIds.has(card.id),
                    selectedRight === card.id,
                  )}
                >
                  {card.text}
                </button>
              ))}
            </div>
          </div>

          {/* Score footer */}
          <p className="mt-3 text-center text-xs font-semibold text-zinc-500 bg-zinc-900/40 py-1.5 rounded-xl border border-zinc-800/60">
            Cocok: <span className="font-black text-brand-text">{matchedIds.size}</span>/{TOTAL_PAIRS}
          </p>
        </>
      )}
    </div>
  )
}
