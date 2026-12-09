// Latar dekoratif "adventure map" untuk Journey — memadukan gradient tema
// (adaptif light/dark) dengan aset PNG environment bergaya ilustrasi (pohon,
// papan penunjuk, batu, semak, api unggun, awan). Semua elemen non-interaktif
// & di belakang konten (z-index 0), opacity ditekan agar node/teks tetap
// kontras. Ditempatkan di sisi/tepi supaya tidak menutupi jalur node tengah.
//
// Dipasang sebagai layer absolut di dalam wrapper Journey yang `relative`.

import Image from 'next/image'

// Pustaka aksen. Dulu 9 aksen diposisikan dalam % dari SATU wrapper setinggi
// seluruh Journey (puluhan ribu px), jadi jaraknya ~3.800px dan layar terasa
// kosong. Sekarang tiap unit punya set kecilnya sendiri (UnitScenery),
// diposisikan dalam px relatif terhadap unit.
const PROPS = {
  tree: { src: '/assets/env-tree.png', width: 92, ratio: 752 / 1275 },
  signpost: { src: '/assets/env-signpost.png', width: 64, ratio: 522 / 603 },
  campfire: { src: '/assets/env-campfire.png', width: 60, ratio: 514 / 591 },
  rock: { src: '/assets/env-rock.png', width: 66, ratio: 521 / 373 },
  bush: { src: '/assets/env-bush.png', width: 64, ratio: 623 / 467 },
  cloud: { src: '/assets/env-cloud.png', width: 76, ratio: 668 / 447 },
} as const
type PropKey = keyof typeof PROPS

// Variasi per unit (bergilir). Aksen utama di sisi "scenery", aksen kecil di
// sisi seberang dekat bawah — sisi seberang atas dipakai Lexi (lihat
// JourneyPath), jadi keduanya tidak bertabrakan.
const SETS: [PropKey, PropKey][] = [
  ['tree', 'bush'],
  ['signpost', 'rock'],
  ['campfire', 'bush'],
  ['tree', 'rock'],
  ['cloud', 'bush'],
]

/** Sisi tempat Lexi berdiri di unit ke-`index` (scenery utama di seberangnya). */
export function lexiSide(index: number): 'left' | 'right' {
  return index % 2 === 0 ? 'left' : 'right'
}

export function UnitScenery({ index }: { index: number }) {
  const [mainKey, minorKey] = SETS[index % SETS.length]
  const sceneSide = lexiSide(index) === 'left' ? 'right' : 'left'
  const items: { key: PropKey; style: React.CSSProperties; opacity: number }[] = [
    { key: mainKey, style: { [sceneSide]: -6, top: 72 }, opacity: 0.75 },
    { key: minorKey, style: { [sceneSide === 'left' ? 'right' : 'left']: 0, bottom: 8 }, opacity: 0.55 },
  ]
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {items.map(({ key, style, opacity }, i) => {
        const p = PROPS[key]
        return (
          <span
            key={i}
            className="absolute select-none"
            style={{ ...style, width: p.width, height: Math.round(p.width / p.ratio), opacity }}
          >
            <Image src={p.src} alt="" fill sizes={`${p.width}px`} className="object-contain" />
          </span>
        )
      })}
    </div>
  )
}

export default function JourneyScenery() {
  return (
    <div
      className="pointer-events-none absolute inset-0 -z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Gradient dasar bertingkat — memberi kedalaman halus, bukan warna flat.
          Memakai token tema (brand) via warna transparan agar ikut light/dark. */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at 50% 0%, color-mix(in srgb, var(--color-brand-300) 22%, transparent), transparent 70%), radial-gradient(ellipse 70% 60% at 50% 100%, color-mix(in srgb, var(--color-brand-400) 14%, transparent), transparent 65%)',
        }}
      />

      {/* Tekstur dot halus — memecah bidang datar tanpa mengganggu. */}
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            'radial-gradient(color-mix(in srgb, var(--color-brand-500) 30%, transparent) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />
    </div>
  )
}
