import React, { useEffect, useState } from 'react';
import { adminAction, uploadMediaFile } from '../lib/api';
import { useEvent } from '../context/EventContext';

export default function Memorial({
  photos = [],
  mediaStorageReady = true,
  onRefresh,
  onAuthError,
}) {
  const { adminToken } = useEvent();
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyPhotoIds, setBusyPhotoIds] = useState({});
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  const [editingId, setEditingId] = useState(null);
  const [editCaption, setEditCaption] = useState('');

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const setPhotoBusy = (id, state) => {
    setBusyPhotoIds((prev) => {
      if (state) return { ...prev, [id]: state };
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleError = (err, fallback) => {
    if (err?.status === 401 || err?.status === 403) {
      onAuthError?.();
      return;
    }
    setStatusMsg({ type: 'error', text: err?.message || fallback });
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setStatusMsg({ type: 'error', text: 'Choose a photo first.' });
      return;
    }
    setSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const uploaded = await uploadMediaFile({
        file,
        folder: 'memorial',
        token: adminToken,
      });
      await adminAction({
        action: 'add_memorial_photo',
        token: adminToken,
        payload: { caption: caption.trim(), photo_url: uploaded.url },
      });
      setCaption('');
      setFile(null);
      setStatusMsg({ type: 'success', text: 'Photo uploaded.' });
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not upload photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (photo) => {
    if (busyPhotoIds[photo.id]) return;
    setPhotoBusy(photo.id, 'saving');
    try {
      await adminAction({
        action: 'update_memorial_photo',
        token: adminToken,
        payload: {
          id: photo.id,
          caption: editCaption.trim(),
          is_published: Boolean(photo.is_published),
        },
      });
      setEditingId(null);
      setStatusMsg({ type: 'success', text: 'Caption updated.' });
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not update caption.');
    } finally {
      setPhotoBusy(photo.id, null);
    }
  };

  const handleToggleVisibility = async (photo) => {
    if (busyPhotoIds[photo.id]) return;
    setPhotoBusy(photo.id, 'toggling');
    setStatusMsg({ type: '', text: '' });
    try {
      await adminAction({
        action: 'update_memorial_photo',
        token: adminToken,
        payload: {
          id: photo.id,
          caption: photo.caption || '',
          is_published: !photo.is_published,
        },
      });
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not update visibility.');
    } finally {
      setPhotoBusy(photo.id, null);
    }
  };

  const handleDelete = async (id) => {
    if (busyPhotoIds[id]) return;
    if (!window.confirm('Delete this photo?')) return;
    setPhotoBusy(id, 'deleting');
    try {
      await adminAction({
        action: 'delete_memorial_photo',
        token: adminToken,
        payload: { id },
      });
      await onRefresh?.(true);
    } catch (err) {
      handleError(err, 'Could not delete photo.');
    } finally {
      setPhotoBusy(id, null);
    }
  };

  return (
    <div className="space-y-5">
      {!mediaStorageReady && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-medium text-blue-900">
          Photo upload is not finished setting up yet. Please ask the developer to add{' '}
          <code className="font-semibold">SUPABASE_SERVICE_ROLE_KEY</code> in server settings.
        </div>
      )}

      <form
        onSubmit={handleUpload}
        className="space-y-3 rounded-3xl border border-blue-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div>
          <h2 className="text-lg font-bold text-slate-900">Event Photos</h2>
          <p className="text-xs text-slate-500">
            Upload highlight photos to show on the Gallery page.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Short caption (optional)"
            className="flex-1 rounded-xl border border-blue-200 bg-blue-50/50 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
          />
          <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-semibold text-blue-900 hover:bg-blue-100">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <img src="/gallery.svg" alt="" className="h-4 w-4 shrink-0" />
            <span className="truncate">{file ? file.name.slice(0, 20) : 'Choose Photo'}</span>
          </label>
        </div>

        {preview && (
          <img
            src={preview}
            alt="Preview"
            className="h-44 w-full rounded-2xl border border-blue-200 object-cover sm:w-64"
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            className={`text-sm font-medium ${
              statusMsg.type === 'error' ? 'text-red-700' : 'text-blue-800'
            }`}
          >
            {statusMsg.text}
          </p>
          <button
            type="submit"
            disabled={saving || !file}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-600 disabled:opacity-50"
          >
            <span>{saving ? 'Uploading…' : 'Upload Photo'}</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((photo) => {
          const isVisible = Boolean(photo.is_published);
          const isEditing = editingId === photo.id;
          const busyAction = busyPhotoIds[photo.id];
          const isBusy = Boolean(busyAction);

          return (
            <div
              key={photo.id}
              className={`overflow-hidden rounded-3xl border shadow-sm transition-all ${
                isVisible
                  ? 'border-blue-200 bg-white'
                  : 'border-slate-300 bg-slate-100/90 opacity-90'
              }`}
            >
              <div className="relative">
                <img
                  src={photo.photo_url}
                  alt={photo.caption || 'Event photo'}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = '/logo.jpeg';
                  }}
                  className={`aspect-[4/3] w-full object-cover transition-opacity ${
                    isVisible ? 'opacity-100' : 'opacity-65'
                  }`}
                />
                <span
                  className={`absolute top-2.5 left-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-sm ${
                    isVisible
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-700 text-white'
                  }`}
                >
                  {isVisible ? 'Visible to students' : 'Hidden'}
                </span>
              </div>

              <div className="space-y-2.5 p-3.5">
                {isEditing ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editCaption}
                      disabled={isBusy}
                      onChange={(e) => setEditCaption(e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleSaveEdit(photo)}
                      className="shrink-0 cursor-pointer rounded-xl bg-blue-500 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                    >
                      {busyAction === 'saving' ? 'Saving…' : 'Save'}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {photo.caption || 'Event Highlight'}
                    </p>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setEditingId(photo.id);
                        setEditCaption(photo.caption || '');
                      }}
                      className="shrink-0 cursor-pointer rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-900 hover:bg-blue-50 disabled:opacity-50"
                    >
                      Edit
                    </button>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleVisibility(photo)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                      isVisible
                        ? 'border-emerald-300 bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                        : 'border-slate-300 bg-slate-200 text-slate-800 hover:bg-slate-300'
                    }`}
                  >
                    <img
                      src={isVisible ? '/visibility.svg' : '/visibility_off.svg'}
                      alt=""
                      className="h-3.5 w-3.5 shrink-0"
                    />
                    <span>
                      {busyAction === 'toggling'
                        ? 'Updating…'
                        : isVisible
                        ? 'Visible'
                        : 'Hidden'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDelete(photo.id)}
                    aria-label="Delete photo"
                    className="cursor-pointer rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busyAction === 'deleting' ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
