// src/lib/api.js

export async function fetchEventData() {
  const res = await fetch('/api/event');
  if (!res.ok) throw new Error('Failed to load event data');
  return res.json();
}

export async function submitVote({ code, category, candidateId }) {
  const res = await fetch('/api/vote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, category, candidateId })
  });
  return res.json();
}

export async function adminAction(body) {
  const res = await fetch('/api/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Admin request failed');
  return data;
}
