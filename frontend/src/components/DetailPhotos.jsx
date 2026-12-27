import React, { useEffect, useState } from 'react';

export default function DetailPhotos({ candidate, onClose }) {
  const photos = candidate?.photos?.length ? candidate.photos : [candidate?.image || '/logo.jpeg'];
  const [index, setIndex] = useState(0);
  const [fitMode, setFitMode] = useState('cover');

  useEffect(() => {
    setIndex(0);
  }, [candidate?.id]);

  if (!candidate) return null;

  const prev = () => setIndex((i) => (i - 1 + photos.length) % photos.length);
  const next = () => setIndex((i) => (i + 1) % photos.length);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl overflow-hidden rounded-3xl bg-slate-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={photos[index]}
          alt={`${candidate.name} photo ${index + 1}`}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = '/logo.jpeg';
          }}
          className={`max-h-[75vh] w-full ${
            fitMode === 'cover' ? 'object-cover object-top' : 'object-contain'
          }`}
        />

        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3 sm:p-4">
          <span className="rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md sm:text-sm">
            #{String(candidate.number || 1).padStart(2, '0')} · {candidate.name} ({index + 1}/
            {photos.length})
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFitMode((m) => (m === 'cover' ? 'contain' : 'cover'))}
              title="Toggle image fit"
              className="cursor-pointer rounded-full bg-black/65 p-2 text-white hover:bg-black/85"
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

        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous photo"
              className="absolute top-1/2 left-3 -translate-y-1/2 cursor-pointer rounded-full bg-white/90 p-2 shadow-md hover:bg-white"
            >
              <img src="/back.svg" alt="" className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next photo"
              className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-full bg-white/90 p-2 shadow-md hover:bg-white"
            >
              <img src="/next.svg" alt="" className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
