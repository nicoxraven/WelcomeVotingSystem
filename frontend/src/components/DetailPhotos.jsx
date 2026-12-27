import React, { useEffect, useState } from 'react';

export default function DetailPhotos({ candidate, onClose }) {
  const photos = candidate?.photos?.length ? candidate.photos : [candidate?.image || '/logo.jpeg'];
  const [index, setIndex] = useState(0);
  // Default to 'contain' so the FULL photo always fits on laptop, tablet, and phone
  const [fitMode, setFitMode] = useState('contain');

  useEffect(() => {
    setIndex(0);
    setFitMode('contain');
  }, [candidate?.id]);

  useEffect(() => {
    if (!candidate) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        setIndex((i) => (i - 1 + photos.length) % photos.length);
      }
      if (e.key === 'ArrowRight' && photos.length > 1) {
        setIndex((i) => (i + 1) % photos.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [candidate, photos.length, onClose]);

  if (!candidate) return null;

  const prev = () => setIndex((i) => (i - 1 + photos.length) % photos.length);
  const next = () => setIndex((i) => (i + 1) % photos.length);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-slate-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Overlay Bar */}
        <div className="z-10 flex shrink-0 items-center justify-between gap-2 bg-black/50 px-3 py-2.5 sm:px-4 sm:py-3">
          <span className="truncate rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md sm:text-sm">
            #{String(candidate.number || 1).padStart(2, '0')} · {candidate.name} ({index + 1}/
            {photos.length})
          </span>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
              title={fitMode === 'contain' ? 'Fill frame' : 'Show full photo'}
              className="cursor-pointer rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
            >
              <img src="/resize.svg" alt="Resize" className="h-4 w-4 brightness-0 invert" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo viewer"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-sm font-extrabold text-slate-900 hover:bg-slate-100"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Full-Height Centered Image Area */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-slate-950">
          <img
            src={photos[index]}
            alt={`${candidate.name} photo ${index + 1}`}
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = '/logo.jpeg';
            }}
            className={`h-full w-full ${
              fitMode === 'contain' ? 'object-contain' : 'object-cover object-top'
            }`}
          />

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={prev}
                aria-label="Previous photo"
                className="absolute top-1/2 left-3 -translate-y-1/2 cursor-pointer rounded-full bg-white/90 p-2.5 shadow-md hover:bg-white"
              >
                <img src="/back.svg" alt="" className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={next}
                aria-label="Next photo"
                className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-full bg-white/90 p-2.5 shadow-md hover:bg-white"
              >
                <img src="/next.svg" alt="" className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {/* Thumbnail Dots */}
        {photos.length > 1 && (
          <div className="flex shrink-0 items-center justify-center gap-2 bg-black/50 py-2.5">
            {photos.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setIndex(idx)}
                aria-label={`View photo ${idx + 1}`}
                className={`h-2 cursor-pointer rounded-full transition-all ${
                  idx === index ? 'w-6 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
