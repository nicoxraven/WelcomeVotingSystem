import React, { useMemo, useState } from 'react';
import { useEvent } from '../context/EventContext';
import { formatYangonDateTime } from '../helpers/eventTime';

export default function Gallery() {
  const {
    control,
    awards = [],
    candidates = [],
    memorialPhotos = [],
    resultsVisible,
    resultsUnavailable,
    publishedResults = [],
    loading,
  } = useEvent();
  const [selectedPhoto, setSelectedPhoto] = useState(null);

  const safeAwards = useMemo(() => (Array.isArray(awards) ? awards : []), [awards]);
  const safeCandidates = useMemo(
    () => (Array.isArray(candidates) ? candidates : []),
    [candidates]
  );
  const safePhotos = useMemo(
    () => (Array.isArray(memorialPhotos) ? memorialPhotos : []),
    [memorialPhotos]
  );
  const safeResults = useMemo(
    () => (Array.isArray(publishedResults) ? publishedResults : []),
    [publishedResults]
  );

  const publishText = control?.results_publish_at
    ? `Results unlock ${formatYangonDateTime(control.results_publish_at)}`
    : 'Results will be shown after announcement';

  const awardCards = useMemo(() => {
    const candidateMap = new Map(safeCandidates.map((c) => [c.id, c]));
    return safeAwards.map((award) => {
      const rows = safeResults
        .filter((r) => r && r.category === award.id)
        .map((r) => {
          const cand = candidateMap.get(r.candidate_id);
          const sectionRaw = cand?.section ?? r.major_or_year ?? '';
          const sectionClean = String(sectionRaw)
            .replace(/\s*[·|-]?\s*\b(boy|girl|male|female)\b/i, '')
            .trim();
          return {
            id: r.candidate_id,
            votes: Number(r.vote_count ?? 0),
            number: cand?.number ?? r.contestant_no ?? 1,
            name: cand?.name ?? r.full_name ?? 'Candidate',
            section: sectionClean,
            photo: cand?.image || r.photo_1_url || '/logo.jpeg',
          };
        })
        .sort((a, b) => b.votes - a.votes);

      const totalVotes = rows.reduce((sum, x) => sum + x.votes, 0);
      const topVotes = rows[0]?.votes || 0;
      const winners = topVotes > 0 ? rows.filter((x) => x.votes === topVotes) : [];
      return { award, rows, totalVotes, winners };
    });
  }, [safeAwards, safeCandidates, safeResults]);

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-3xl border border-blue-200 bg-gradient-to-br from-blue-300 via-blue-200 to-sky-100 p-4 shadow-md sm:p-6">
        <div className="space-y-1.5">
          <span className="inline-block rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-blue-700 shadow-sm">
            {resultsVisible ? 'Official Results' : publishText}
          </span>
          <h1 className="text-2xl font-extrabold text-blue-900 sm:text-3xl">2027 Winners</h1>
        </div>

        {!resultsVisible ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {safeAwards.length === 0 ? (
              <p className="rounded-2xl bg-white/90 p-4 text-sm text-slate-600 sm:col-span-2">
                Winners will appear here once announced.
              </p>
            ) : (
              safeAwards.map((award) => (
                <div
                  key={award.id}
                  className="rounded-2xl border border-blue-200 bg-white/90 p-4 shadow-sm"
                >
                  <h2 className="text-xs font-bold uppercase text-blue-600">
                    {award.label || award.name}
                  </h2>
                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {control?.results_publish_at
                      ? `Unlocks ${formatYangonDateTime(control.results_publish_at)}`
                      : 'Announcing Soon'}
                  </p>
                </div>
              ))
            )}
          </div>
        ) : resultsUnavailable ? (
          <p className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-600">
            Results are published, but vote totals are temporarily unavailable. Please check again shortly.
          </p>
        ) : awardCards.length === 0 ? (
          <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
            No awards to show yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {awardCards.map(({ award, rows, totalVotes, winners }) => (
              <div
                key={award.id}
                className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase text-blue-700">
                    {award.label || award.name}
                  </h2>
                  <span className="text-xs font-medium text-slate-500">
                    {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
                  </span>
                </div>

                {winners.length === 0 ? (
                  <p className="text-sm text-slate-500">No votes recorded.</p>
                ) : (
                  <div className="space-y-2.5">
                    {winners.map((winner) => {
                      const pct =
                        totalVotes > 0 ? Math.round((winner.votes / totalVotes) * 100) : 0;
                      return (
                        <div
                          key={winner.id}
                          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2.5"
                        >
                          <img
                            src={winner.photo}
                            alt={winner.name}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = '/logo.jpeg';
                            }}
                            className="h-14 w-14 shrink-0 rounded-xl object-cover object-top"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="text-[11px] font-semibold text-blue-700">
                              {winners.length > 1 ? 'Tie · Co-Winner' : 'Winner'}
                            </span>
                            <p className="truncate text-sm font-bold text-slate-900">
                              #{String(winner.number || 1).padStart(2, '0')} {winner.name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {winner.section ? `${winner.section} · ` : ''}
                              {winner.votes} votes ({pct}%)
                            </p>
                          </div>
                        </div>
                      );
                    })}

                    {rows.length > winners.length && (
                      <div className="space-y-1.5 pt-1">
                        {rows
                          .filter((r) => !winners.some((w) => w.id === r.id))
                          .slice(0, 3)
                          .map((runner) => {
                            const pct =
                              totalVotes > 0 ? Math.round((runner.votes / totalVotes) * 100) : 0;
                            return (
                              <div key={runner.id} className="space-y-1">
                                <div className="flex items-center justify-between text-xs text-slate-700">
                                  <span className="truncate font-medium">
                                    #{String(runner.number || 1).padStart(2, '0')} {runner.name}
                                  </span>
                                  <span className="shrink-0 pl-2 font-semibold text-slate-600">
                                    {runner.votes} ({pct}%)
                                  </span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className="h-full rounded-full bg-blue-400"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-slate-900">Event Moments</h2>

        {loading && safePhotos.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            Loading photos…
          </p>
        ) : safePhotos.length === 0 ? (
          <p className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            No event photos yet.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {safePhotos.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setSelectedPhoto(photo)}
                className="group cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm"
              >
                <img
                  src={photo.photo_url}
                  alt={photo.caption || 'Event moment'}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/logo.jpeg';
                  }}
                  className="aspect-square w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                {photo.caption && (
                  <p className="truncate px-3 py-2 text-xs font-medium text-slate-700">
                    {photo.caption}
                  </p>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {selectedPhoto && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="max-w-2xl overflow-hidden rounded-3xl bg-slate-950 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={selectedPhoto.photo_url}
              alt={selectedPhoto.caption || 'Event moment'}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/logo.jpeg';
              }}
              className="max-h-[75vh] w-full object-contain"
            />
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <p className="text-sm font-medium">{selectedPhoto.caption || 'Event Highlight'}</p>
              <button
                type="button"
                onClick={() => setSelectedPhoto(null)}
                className="cursor-pointer rounded-xl bg-white/15 px-3 py-1 text-xs font-semibold hover:bg-white/25"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
