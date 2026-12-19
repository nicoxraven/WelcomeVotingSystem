import React from 'react';
import sydney from '../assets/sydney.jpg';

export default function DetailPhotos() {
  return (
    <div className="relative w-full overflow-hidden rounded-2xl">
      {/* 1. Base Layer: Sets the size of the container */}
      <img src={sydney} alt="Candidate detail" className="w-full object-cover" />

      {/* 2. Top Overlay Bar: Stretched full-width with inset-x-0 */}
      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
        <span className="rounded-full bg-black/60 px-3 py-1 text-sm font-medium text-white backdrop-blur-md">
          #01 · Formal (1/3)
        </span>

        <div className="flex items-center gap-2">
          <button className="rounded-full bg-black/60 p-2 text-white backdrop-blur-md hover:bg-black/80">
            <img src="/resize.svg" alt="Resize" className="h-5 w-5" />
          </button>
          <button className="flex h-9 w-9 items-center justify-center rounded-full bg-white font-bold text-gray-800 shadow hover:bg-gray-100">
            X
          </button>
        </div>
      </div>

      {/* 3. Middle Navigation Arrows: Placed directly against the relative parent */}
      <button className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow-md hover:bg-white">
        <img src="/back.svg" alt="Previous" className="h-5 w-5" />
      </button>

      <button className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow-md hover:bg-white">
        <img src="/next.svg" alt="Next" className="h-5 w-5" />
      </button>
    </div>
  );
}
