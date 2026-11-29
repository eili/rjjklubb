import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
} from 'lucide-react';

export interface PhotoGalleryItem {
  url: string;
  title?: string;
  caption?: string;
  category?: string;
}

export type PhotoGalleryInput = string | PhotoGalleryItem;

interface NormalizedPhoto {
  url: string;
  title?: string;
  caption?: string;
  category?: string;
}

interface PhotoGalleryProps {
  images: PhotoGalleryInput[];
  title?: string;
  subtitle?: string;
  eyebrow?: string;
  columns?: 2 | 3 | 4;
  aspectRatio?: 'square' | '4/3' | '16/9';
  emptyMessage?: string;
  className?: string;
}

export const PhotoGallery: React.FC<PhotoGalleryProps> = ({
  images,
  title,
  subtitle,
  eyebrow = 'Bildegalleri',
  columns = 3,
  aspectRatio = '4/3',
  emptyMessage = 'Ingen bilder tilgjengelig ennå.',
  className = '',
}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // Normalize string URLs and object items, filtering invalid/unresolved cloud refs
  const normalizedImages = useMemo<NormalizedPhoto[]>(() => {
    const seen = new Set<string>();
    const list: NormalizedPhoto[] = [];

    for (const entry of images) {
      const item: NormalizedPhoto =
        typeof entry === 'string' ? { url: entry } : entry;
      const cleanUrl = (item.url || '').trim();
      if (!cleanUrl || cleanUrl.startsWith('firestore-image://')) continue;
      if (seen.has(cleanUrl)) continue;
      seen.add(cleanUrl);
      list.push({
        url: cleanUrl,
        title: item.title,
        caption: item.caption,
        category: item.category,
      });
    }

    return list;
  }, [images]);

  const activePhoto =
    activeIndex !== null && normalizedImages[activeIndex]
      ? normalizedImages[activeIndex]
      : null;

  const handleClose = useCallback(() => {
    setActiveIndex(null);
  }, []);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || normalizedImages.length === 0) return null;
      return (prev + 1) % normalizedImages.length;
    });
  }, [normalizedImages.length]);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || normalizedImages.length === 0) return null;
      return (prev - 1 + normalizedImages.length) % normalizedImages.length;
    });
  }, [normalizedImages.length]);

  // Keyboard navigation & body scroll lock when lightbox is open
  useEffect(() => {
    if (activeIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [activeIndex, handleClose, handleNext, handlePrev]);

  const gridColsClass =
    columns === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : columns === 4
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  const aspectClass =
    aspectRatio === 'square'
      ? 'aspect-square'
      : aspectRatio === '16/9'
      ? 'aspect-video'
      : 'aspect-[4/3]';

  if (normalizedImages.length === 0) {
    if (!title && !emptyMessage) return null;
    return (
      <div
        className={`bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm text-center ${className}`}
      >
        {title && (
          <h3 className="font-heading text-xl font-bold text-stone-900 mb-2">
            {title}
          </h3>
        )}
        <p className="text-xs text-stone-500">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div
      className={`bg-white p-6 sm:p-8 rounded-3xl border border-stone-200 shadow-sm space-y-6 ${className}`}
    >
      {/* Header */}
      {(title || subtitle) && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            {eyebrow && (
              <div className="flex items-center gap-2 text-amber-700 text-xs font-bold uppercase tracking-wider mb-1">
                <Camera className="w-4 h-4" />
                <span>{eyebrow}</span>
              </div>
            )}
            {title && (
              <h3 className="font-heading text-2xl font-bold text-stone-900">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-stone-500 mt-0.5 max-w-2xl">
                {subtitle}
              </p>
            )}
          </div>
          <span className="text-[11px] font-mono text-stone-500 shrink-0">
            {normalizedImages.length} {normalizedImages.length === 1 ? 'bilde' : 'bilder'} • Klikk for å forstørre
          </span>
        </div>
      )}

      {/* Responsive Image Grid */}
      <div className={`grid ${gridColsClass} gap-4`}>
        {normalizedImages.map((photo, idx) => (
          <button
            key={`${photo.url}-${idx}`}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className={`group relative w-full ${aspectClass} rounded-2xl overflow-hidden bg-stone-900 border border-stone-200 shadow-sm hover:shadow-xl hover:border-amber-400/70 transition-all duration-300 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-500`}
            aria-label={photo.title ? `Åpne bilde: ${photo.title}` : `Åpne bilde ${idx + 1}`}
          >
            <img
              src={photo.url}
              alt={photo.title || `Klubbfoto ${idx + 1}`}
              loading="lazy"
              className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-stone-950/15 to-transparent opacity-70 group-hover:opacity-95 transition-opacity" />

            {/* Category badge */}
            {photo.category && (
              <span className="absolute top-3 left-3 px-2 py-0.5 rounded-lg bg-stone-900/80 backdrop-blur-md text-amber-400 font-mono text-[10px] font-bold uppercase tracking-wider border border-stone-700/80">
                {photo.category}
              </span>
            )}

            {/* Lightbox expand icon */}
            <span className="absolute top-3 right-3 p-1.5 rounded-xl bg-stone-900/75 text-white opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity border border-stone-700/70 shadow">
              <Maximize2 className="w-3.5 h-3.5" />
            </span>

            {/* Optional title & caption */}
            {(photo.title || photo.caption) && (
              <div className="absolute bottom-3 left-3 right-3 text-white">
                {photo.title && (
                  <h4 className="font-heading font-bold text-xs sm:text-sm leading-snug group-hover:text-amber-400 transition-colors line-clamp-1">
                    {photo.title}
                  </h4>
                )}
                {photo.caption && (
                  <p className="text-[11px] text-stone-300 line-clamp-1 mt-0.5">
                    {photo.caption}
                  </p>
                )}
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Lightbox Modal */}
      {activePhoto && activeIndex !== null && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-6 bg-stone-950/92 backdrop-blur-md animate-in fade-in"
          onClick={handleClose}
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title || 'Bildeforhåndsvisning'}
        >
          <div
            className="bg-stone-900 text-white rounded-3xl max-w-4xl w-full max-h-[92vh] border border-stone-800 shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Lightbox Top Bar */}
            <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-stone-800 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 text-amber-400 font-mono text-xs font-bold shrink-0">
                  {activeIndex + 1} / {normalizedImages.length}
                </span>
                {activePhoto.category && (
                  <span className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
                    {activePhoto.category}
                  </span>
                )}
                {activePhoto.title && (
                  <span className="text-xs sm:text-sm font-semibold text-stone-200 truncate">
                    {activePhoto.title}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0 ml-2">
                {normalizedImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white transition-colors cursor-pointer"
                      title="Forrige bilde (Venstre pil)"
                      aria-label="Forrige bilde"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white transition-colors cursor-pointer"
                      title="Neste bilde (Høyre pil)"
                      aria-label="Neste bilde"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="p-2 rounded-xl bg-stone-800 hover:bg-red-600 text-stone-200 hover:text-white transition-colors ml-1 cursor-pointer"
                  title="Lukk (Esc)"
                  aria-label="Lukk bildevisning"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Lightbox Main Image Stage */}
            <div className="relative bg-black flex items-center justify-center flex-1 min-h-[260px] max-h-[70vh] overflow-hidden select-none">
              <img
                src={activePhoto.url}
                alt={activePhoto.title || `Bilde ${activeIndex + 1}`}
                className="max-h-[70vh] max-w-full w-auto object-contain"
              />

              {normalizedImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-stone-900/75 hover:bg-stone-800 text-white border border-stone-700/70 transition-all cursor-pointer shadow-lg"
                    aria-label="Forrige bilde"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-stone-900/75 hover:bg-stone-800 text-white border border-stone-700/70 transition-all cursor-pointer shadow-lg"
                    aria-label="Neste bilde"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Caption / Thumbnail strip footer */}
            {(activePhoto.caption || normalizedImages.length > 1) && (
              <div className="p-4 sm:px-5 bg-stone-900 border-t border-stone-800 space-y-3 shrink-0">
                {activePhoto.caption && (
                  <p className="text-xs text-stone-300 leading-relaxed">
                    {activePhoto.caption}
                  </p>
                )}

                {normalizedImages.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {normalizedImages.map((thumb, i) => (
                      <button
                        key={`thumb-${thumb.url}-${i}`}
                        type="button"
                        onClick={() => setActiveIndex(i)}
                        className={`relative w-14 h-10 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                          i === activeIndex
                            ? 'border-amber-400 ring-2 ring-amber-400/30 opacity-100'
                            : 'border-stone-700 opacity-55 hover:opacity-90'
                        }`}
                        aria-label={`Vis bilde ${i + 1}`}
                      >
                        <img
                          src={thumb.url}
                          alt={thumb.title || `Miniatyrbilde ${i + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
