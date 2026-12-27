import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminAction } from '../lib/api';
import { useEvent } from '../context/EventContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();
  const { setAdminSession } = useEvent();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const data = await adminAction({
        action: 'login',
        email: email.trim(),
        password,
      });
      setAdminSession(data.token, data.admin);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-h-[75vh] flex-col items-center justify-center px-2"
    >
      <div className="w-full max-w-md space-y-5 rounded-3xl border border-blue-200 bg-white p-6 shadow-lg">
        <div className="flex flex-col items-center space-y-2.5 text-center">
          <img
            src="/logo.jpeg"
            alt="UCS Meiktila"
            className="h-20 w-20 rounded-2xl object-cover shadow-sm"
          />
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
            COMMITTEE ACCESS ONLY
          </span>
          <h1 className="text-2xl font-extrabold text-slate-900">Admin Sign In</h1>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <div className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Admin email"
            className="w-full rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm text-slate-900 outline-none focus:border-blue-500"
          />
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            className="w-full rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-sm text-slate-900 outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-2xl bg-blue-500 py-3 text-base font-extrabold text-white shadow-sm transition-colors hover:bg-blue-600 disabled:opacity-60"
          >
            {submitting ? 'Signing in…' : 'Login'}
          </button>
        </div>
      </div>
    </form>
  );
}
