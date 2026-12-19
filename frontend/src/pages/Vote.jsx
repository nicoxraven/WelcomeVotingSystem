// import React, { useState } from 'react'
// import sydney from '../assets/sydney.jpg'

// export default function Vote() {

//   let [selectedSection, setSelectedSection] = useState('king')
//   return (
//     // Fixed typo: calc() and 100vh
//     <div className='mt-5 flex h-[calc(100vh-70px)] flex-col overflow-hidden'>
//       {/* Top Toggle Bar */}
//       <div className='mb-3 flex w-full shrink-0 justify-between space-x-3 rounded-xl bg-blue-300 p-1'>
//         <div onClick={e => setSelectedSection('king')} className={selectedSection == 'king' ? `flex w-full cursor-pointer items-center justify-center space-x-3 rounded-xl bg-white p-2 font-medium shadow-sm` : `flex w-full cursor-pointer items-center justify-center space-x-3 rounded-xl`}>
//           <img src="/vote.svg" alt="" className='h-5 w-5' />
//           <p>King(10)</p>
//         </div>
//         <div onClick={e => setSelectedSection('queen')} className={selectedSection == 'queen' ? `flex w-full cursor-pointer items-center justify-center space-x-3 rounded-xl bg-white p-2 font-medium shadow-sm` : `flex w-full cursor-pointer items-center justify-center space-x-3 rounded-xl`}>
//           <img src='/vote.svg' alt="" className='h-5 w-5' />
//           <p>Queen(12)</p>
//         </div>
//       </div>

//       <div className='grid min-h-0 flex-1 xl:grid-cols-5 grid-rows-2 grid-cols-2 grid-rows-2 gap-3'>
//         {[1, 2, 3, 4, 5 ,6 ,7, 8, 9, 10, 11, 12].map((item) => (
//           <div
//             key={item}
//             className='flex min-h-0 flex-col overflow-hidden rounded-4xl border border-gray-200 bg-white shadow-sm transition-shadow duration-300 hover:shadow-md'
//           > 
//             <div className='relative min-h-0 flex-1 overflow-hidden'>
//               <img
//                 src={sydney}
//                 className='h-full w-full object-bottom transition-transform duration-500 ease-out group-hover:scale-105 cursor-pointer'
//                 alt="Sydney Sweeney"
//               />
//               <div className='absolute inset-x-0 bottom-0 bg-black/30 px-2 py-2 text-center backdrop-blur-md'>
//                 <h1 className=' text-base font-bold text-white sm:text-xl'>
//                   Sydney Sweeney
//                 </h1>
//                 <span className='block truncate text-xs text-gray-200 sm:text-sm'>
//                   Fresher-Section(B)
//                 </span>
//               </div>
//             </div>

//             <div className='flex shrink-0 cursor-pointer items-center justify-between bg-white px-4 py-2.5 text-sm font-medium text-gray-800 hover:bg-gray-50'>
//               <span>View 3 Photos</span>
//               <img src="/forward.svg" alt="" className='h-4 w-4' />
//             </div>
//           </div>
//         ))}
//       </div>
//     </div>
//   )
// }

import React, { useState } from 'react';
import sydney from '../assets/sydney.jpg';

// Mock data so King (10) and Queen (12) dynamically render the right counts
const CANDIDATES = {
  king: Array.from({ length: 10 }, (_, i) => ({
    id: `king-${i + 1}`,
    number: i + 1,
    name: `King Candidate ${i + 1}`,
    section: `Fresher - Section (${String.fromCharCode(65 + (i % 4))})`,
    photoCount: 3,
    image: sydney, // Replace with actual candidate images
  })),
  queen: Array.from({ length: 12 }, (_, i) => ({
    id: `queen-${i + 1}`,
    number: i + 1,
    name: i === 0 ? 'Sydney Sweeney' : `Queen Candidate ${i + 1}`,
    section: `Fresher - Section (${String.fromCharCode(65 + (i % 4))})`,
    photoCount: 3,
    image: sydney,
  })),
};

export default function Vote() {
  const [selectedSection, setSelectedSection] = useState('king');
  const [votes, setVotes] = useState({ king: null, queen: null });

  const currentList = CANDIDATES[selectedSection];
  const currentVoteId = votes[selectedSection];

  const handleVote = (e, candidateId) => {
    e.stopPropagation();
    setVotes((prev) => ({
      ...prev,
      [selectedSection]: prev[selectedSection] === candidateId ? null : candidateId,
    }));
  };

  return (
    <div className="min-h-[calc(100vh-70px)] bg-slate-50 px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Header & Segmented Toggle Control */}
        <div className="mb-8 flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Fresher Welcome Voting
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Select your favorite candidate for King & Queen
            </p>
          </div>

          {/* Modern Segmented Pill Toggle */}
          <div className="flex w-full rounded-2xl bg-slate-200/80 p-1.5 sm:w-auto sm:min-w-[320px]">
            <button
              type="button"
              onClick={() => setSelectedSection('king')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 ${
                selectedSection === 'king'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CrownIcon className="h-4 w-4" />
              <span>King (10)</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedSection('queen')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all duration-200 ${
                selectedSection === 'queen'
                  ? 'bg-white text-rose-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CrownIcon className="h-4 w-4" />
              <span>Queen (12)</span>
            </button>
          </div>
        </div>

        {/* Responsive Candidate Grid */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {currentList.map((candidate) => {
            const isVoted = currentVoteId === candidate.id;

            return (
              <div
                key={candidate.id}
                className={`group flex flex-col overflow-hidden rounded-3xl border bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                  isVoted
                    ? selectedSection === 'king'
                      ? 'border-indigo-500 ring-2 ring-indigo-500/20'
                      : 'border-rose-500 ring-2 ring-rose-500/20'
                    : 'border-slate-200/80 shadow-sm'
                }`}
              >
                {/* Portrait Image Container (3:4 Aspect Ratio) */}
                <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-100">
                  <img
                    src={candidate.image}
                    alt={candidate.name}
                    className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                  />

                  {/* Candidate Number Badge */}
                  <div className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-xs font-bold text-white backdrop-blur-md">
                    #{candidate.number}
                  </div>

                  {/* Vote Action Button */}
                  <button
                    type="button"
                    onClick={e => handleVote(e, candidate.id)}
                    className={`absolute right-3 top-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md transition-all ${
                      isVoted
                        ? selectedSection === 'king'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-rose-600 text-white'
                        : 'bg-white/90 text-slate-800 hover:bg-white'
                    }`}
                  >
                    <HeartIcon className="h-3.5 w-3.5" filled={isVoted} />
                    <span>{isVoted ? 'Voted' : 'Vote'}</span>
                  </button>

                  {/* Gradient Overlay with Name & Section */}
                  <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/45 to-transparent px-4 pb-3.5 pt-10 text-left">
                    <h2 className="truncate text-lg font-bold text-white">
                      {candidate.name}
                    </h2>
                    <p className="truncate text-xs font-medium text-slate-200">
                      {candidate.section}
                    </p>
                  </div>
                </div>

                {/* Card Footer Action */}
                <button
                  type="button"
                  onClick={() => console.log('Open gallery for:', candidate.name)}
                  className="flex w-full items-center justify-between bg-white px-4 py-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <span>View {candidate.photoCount} Photos</span>
                  <ChevronRightIcon className="h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-slate-700" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* Clean Inline SVG Icons */
function CrownIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />
    </svg>
  );
}

function HeartIcon({ className, filled }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

function ChevronRightIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}