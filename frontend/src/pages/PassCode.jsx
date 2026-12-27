import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEvent } from '../context/EventContext';

export default function PassCode({ setPassOpen }) {
  const { passCode, setPassCode, syncCodeProgress, awards, codeStatusError } = useEvent();
  const [input, setInput] = useState(passCode || '');
  const [msg, setMsg] = useState(codeStatusError || '');
  const [checking, setChecking] = useState(false);
  const navigate = useNavigate();

  const closeModal = () => {
    if (typeof setPassOpen === 'function') setPassOpen(false);
    else navigate('/');
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    const cleaned = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length !== 6) {
      setMsg('Enter your exact 6-character voting code (no prefix).');
      return;
    }

    setChecking(true);
    setMsg('');
    try {
      const res = await syncCodeProgress(cleaned);
      if (!res?.ok) {
        setMsg(res?.error || 'Invalid voting code.');
        return;
      }
      closeModal();
    } catch (err) {
      setMsg(err.message || 'Unable to verify code right now. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  const awardCount = awards.length;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 px-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-blue-200 bg-white p-6 text-center shadow-2xl">
        <button
          type="button"
          onClick={closeModal}
          aria-label="Close modal"
          className="absolute top-3 right-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-700 hover:bg-red-100 hover:text-red-600"
        >
          ✕
        </button>

        <form onSubmit={handleUnlock} className="space-y-4">
          <div className="flex items-center justify-center gap-2">
            <img src="/key.svg" alt="" className="h-9 w-9 shrink-0 rounded-xl bg-blue-50 p-2" />
            <h2 className="text-2xl font-extrabold text-slate-900">Enter Your Code</h2>
          </div>

          <p className="text-sm text-slate-500">
            {awardCount > 0
              ? `Vote once in each of the ${awardCount} active awards. Progress syncs automatically across devices.`
              : 'Enter the 6-character code from your voting slip.'}
          </p>

          <input
            type="text"
            value={input}
            onChange={(e) => {
              const sanitized = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
              setInput(sanitized);
              if (msg) setMsg('');
            }}
            placeholder="6W45FS"
            maxLength={6}
            autoComplete="off"
            spellCheck={false}
            disabled={checking}
            className="w-full rounded-2xl border-2 border-blue-200 bg-blue-50 px-4 py-3 text-center text-3xl font-extrabold tracking-[0.25em] text-blue-950 uppercase outline-none focus:border-blue-500 disabled:opacity-60"
          />

          <p className="text-[11px] font-medium text-slate-400">
            6 letters/numbers · no prefix · votes cannot be changed after submitting
          </p>

          {msg && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {msg}
            </p>
          )}

          <div className="flex gap-2">
            {passCode && (
              <button
                type="button"
                disabled={checking}
                onClick={() => {
                  setPassCode('');
                  setInput('');
                  setMsg('');
                }}
                className="cursor-pointer rounded-2xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Clear
              </button>
            )}
            <button
              type="submit"
              disabled={checking || input.trim().length !== 6}
              className="flex-1 cursor-pointer rounded-2xl bg-blue-500 py-3 text-base font-extrabold text-white shadow-sm hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {checking ? 'Checking…' : 'Unlock Ballot'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
