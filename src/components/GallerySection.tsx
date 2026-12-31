import { useState, useEffect } from 'react';
import { X, Expand } from 'lucide-react';

interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  location: string;
  src: string;
  featured?: boolean;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'cosmic-bay',
    title: 'Harmoni Kembang Api di Teluk Tengah Malam',
    caption: 'Pancaran emas, ungu tua, dan perak memantul lembut di atas perairan tenang di bawah langit penuh bintang.',
    location: 'Pesisir Selatan',
    src: '/src/assets/images/gallery_cosmic_fireworks_1798427741167.jpg',
    featured: true,
  },
  {
    id: 'gala-skyline',
    title: 'Malam Gala di Atas Cakrawala Kota',
    caption: 'Suasana hangat teras puncak menatap gemerlap gedung bertingkat saat detik-detik pergantian tahun semakin dekat.',
    location: 'Menara Utara',
    src: '/src/assets/images/gallery_gala_skyline_1798427740231.jpg',
  },
  {
    id: 'golden-nebula',
    title: 'Nebula Emas di Ujung Galaksi',
    caption: 'Debu kosmik berwarna emas, ungu tua, magenta lembut, dan cyan halus melayang tanpa batas.',
    location: 'Ruang Angkasa Dalam',
    src: '/src/assets/images/gallery_golden_nebula_1798427741926.jpg',
  },
  {
    id: 'sky-lanterns',
    title: 'Lentera Harapan yang Mengudara',
    caption: 'Ratusan cahaya lentera keemasan membawa doa dan harapan tulus menuju cakrawala malam.',
    location: 'Lembah Danau Tenang',
    src: '/src/assets/images/gallery_lantern_night_1798427741377.jpg',
  },
  {
    id: 'midnight-toast',
    title: 'Bersulang untuk Awal yang Baru',
    caption: 'Kilau kristal dan gelembung keemasan menemani rasa syukur atas seluruh perjalanan sepanjang tahun.',
    location: 'Ruang Jamuan Malam',
    src: '/src/assets/images/gallery_champagne_toast_1798427744422.jpg',
  },
];

interface GallerySectionProps {
  celebrationYear: number;
}

export function GallerySection({ celebrationYear }: GallerySectionProps) {
  const [activeItem, setActiveItem] = useState<GalleryItem | null>(null);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!activeItem) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeItem]);

  return (
    <section
      id="galeri"
      className="relative z-10 mx-auto w-full max-w-6xl scroll-mt-16 px-5 py-20 sm:px-8 lg:py-28"
    >
      <div className="mb-12 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-xs font-medium tracking-[0.22em] text-[#e6c667]/85 uppercase">
            01 · Galeri Perayaan
          </p>
          <h2
            className="font-display text-balance font-semibold tracking-wide text-[#f8e7b2]"
            style={{ fontSize: 'clamp(1.75rem, 3.2vw, 2.5rem)', lineHeight: 1.18 }}
          >
            Momen Kemilau Menyambut {celebrationYear}
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-slate-300/85">
          Kumpulan potret perayaan yang memadukan kehangatan cahaya emas dengan keheningan langit malam tak berbatas.
        </p>
      </div>

      {/* Asymmetric editorial layout: 1 featured 16:9 span + 4 balanced 4:3 cards */}
      <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
        {GALLERY_ITEMS.map((item, idx) => {
          const isFeatured = Boolean(item.featured);
          const isRowOneSibling = idx === 1;
          const isBroken = Boolean(brokenIds[item.id]);

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveItem(item)}
              aria-label={`Perbesar gambar ${item.title}`}
              className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#d4af37]/30 bg-[#0a1026]/55 text-left shadow-[0_16px_42px_rgba(4,7,20,0.58)] transition-all duration-300 hover:border-[#f7e29a]/65 hover:shadow-[0_22px_54px_rgba(212,175,55,0.16)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7e29a] cursor-pointer ${
                isFeatured ? 'md:col-span-2 lg:col-span-2' : ''
              }`}
            >
              <div
                className={`relative w-full overflow-hidden ${
                  isFeatured
                    ? 'aspect-[16/9]'
                    : isRowOneSibling
                    ? 'aspect-[4/3] lg:aspect-auto lg:h-full lg:flex-1'
                    : 'aspect-[4/3]'
                }`}
              >
                {!isBroken ? (
                  <img
                    src={item.src}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenIds((prev) => ({ ...prev, [item.id]: true }))
                    }
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#151b3d] via-[#23123f] to-[#0a1026] px-6 text-center">
                    <span className="font-display text-sm text-[#e6c667]/85">
                      {item.title}
                    </span>
                  </div>
                )}

                {/* Measured gradient scrim for effortless caption legibility */}
                <div
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040714]/95 via-[#040714]/52 to-transparent"
                  aria-hidden="true"
                />

                {/* Gleaming light sweep on hover */}
                <div
                  className="gallery-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#fff6d1]/25 to-transparent -translate-x-[140%]"
                  aria-hidden="true"
                />

                {/* Corner expand affordance on hover */}
                <div
                  className="pointer-events-none absolute top-4 right-4 flex h-9 w-9 items-center justify-center rounded-full border border-[#d4af37]/40 bg-[#040714]/65 text-[#f7e29a] opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                  aria-hidden="true"
                >
                  <Expand className="h-4 w-4" />
                </div>

                {/* Caption overlay */}
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                  <p className="mb-1 text-xs font-medium tracking-wide text-[#f7e29a]/95">
                    {item.location}
                  </p>
                  <h3 className="font-display text-[15px] font-semibold leading-snug text-white drop-shadow-[0_2px_8px_rgba(4,7,20,0.85)] sm:text-base">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-200/90 sm:text-[13px]">
                    {item.caption}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Accessible Lightbox Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#040714]/88 p-4 backdrop-blur-md sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.title}
          onClick={() => setActiveItem(null)}
        >
          <div
            className="animate-soft-reveal relative w-full max-w-4xl overflow-hidden rounded-2xl border border-[#d4af37]/50 bg-[#0a1026]/95 shadow-[0_28px_80px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveItem(null)}
              aria-label="Tutup pratinjau gambar"
              className="absolute top-4 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#d4af37]/45 bg-[#040714]/75 text-[#f7e29a] transition-colors hover:border-[#f7e29a] hover:bg-[#0a1026] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7e29a] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="aspect-[16/10] w-full bg-[#040714]">
              <img
                src={activeItem.src}
                alt={activeItem.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain sm:object-cover"
              />
            </div>

            <div className="border-t border-[#d4af37]/20 p-5 sm:p-6">
              <p className="text-xs font-medium text-[#e6c667]">{activeItem.location}</p>
              <h3 className="font-display mt-1 text-xl font-semibold text-slate-50">
                {activeItem.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {activeItem.caption}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
