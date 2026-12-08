import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { PhotoItem, PhotoQualityFlag } from '../types';
import {
  encodePhotoForAi,
  getActivePhotoUrl,
  processUploadedPhoto,
} from '../utils/lightFix';
import { playClickTick } from '../utils/sound';

interface Station2PhotosProps {
  photos: PhotoItem[];
  onChangePhotos: (next: PhotoItem[]) => void;
  isDone: boolean;
  onComplete: () => void;
}

const FLAG_STYLES: Record<Exclude<PhotoQualityFlag, ''>, string> = {
  good: 'text-[var(--signal-good)]',
  dark: 'text-[var(--signal-warn)]',
  blurry: 'text-[var(--signal-error)]',
  tilted: 'text-[var(--signal-warn)]',
};

export default function Station2Photos({
  photos,
  onChangePhotos,
  isDone,
  onComplete,
}: Station2PhotosProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [processingFiles, setProcessingFiles] = useState(false);
  const [comparisonId, setComparisonId] = useState<string | null>(null);
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const reelPhotos = photos.filter((p) => p.inReel);
  const reelCountValid = reelPhotos.length >= 3 && reelPhotos.length <= 8;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMessage('');
    setStatusMessage('');

    const validFiles = Array.from(fileList).filter((f) =>
      ['image/jpeg', 'image/png', 'image/jpg'].includes(f.type.toLowerCase()) ||
      /\.(jpe?g|png)$/i.test(f.name)
    );

    if (validFiles.length === 0) {
      setErrorMessage('Please choose JPEG or PNG home photos.');
      return;
    }

    const remainingSlots = Math.max(0, 20 - photos.length);
    if (remainingSlots === 0) {
      setErrorMessage('Maximum 20 photos already added. Remove a photo to upload more.');
      return;
    }

    const batch = validFiles.slice(0, remainingSlots);
    setProcessingFiles(true);

    try {
      let currentReelCount = photos.filter((p) => p.inReel).length;
      const added: PhotoItem[] = [];

      for (let i = 0; i < batch.length; i++) {
        const autoTick = currentReelCount < 8;
        if (autoTick) currentReelCount++;
        const item = await processUploadedPhoto(batch[i], photos.length + i, autoTick);
        added.push(item);
      }

      onChangePhotos([...photos, ...added]);
      playClickTick();
      if (validFiles.length > remainingSlots) {
        setStatusMessage(`Added ${added.length} photos (20 photo limit reached). Auto light applied locally.`);
      } else {
        setStatusMessage(`Added ${added.length} photo${added.length > 1 ? 's' : ''}. Auto light fix applied in your browser.`);
      }
    } catch {
      setErrorMessage('Some photos could not be decoded. Please try standard JPEG or PNG images.');
    } finally {
      setProcessingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const toggleAutoLight = (id: string, useAutoLight: boolean) => {
    playClickTick();
    onChangePhotos(photos.map((p) => (p.id === id ? { ...p, useAutoLight } : p)));
  };

  const toggleInReel = (id: string) => {
    playClickTick();
    setErrorMessage('');
    onChangePhotos(
      photos.map((p) => {
        if (p.id !== id) return p;
        if (!p.inReel && reelPhotos.length >= 8) {
          setErrorMessage('You can include up to 8 photos in the reel. Untick one first.');
          return p;
        }
        return { ...p, inReel: !p.inReel };
      })
    );
  };

  const updateRoomName = (id: string, roomName: string) => {
    onChangePhotos(photos.map((p) => (p.id === id ? { ...p, roomName } : p)));
  };

  const removePhoto = (id: string) => {
    playClickTick();
    onChangePhotos(photos.filter((p) => p.id !== id));
  };

  const moveReelPhoto = (reelIndex: number, direction: -1 | 1) => {
    const targetIndex = reelIndex + direction;
    if (targetIndex < 0 || targetIndex >= reelPhotos.length) return;
    playClickTick();

    const reorderedReel = [...reelPhotos];
    const [moved] = reorderedReel.splice(reelIndex, 1);
    reorderedReel.splice(targetIndex, 0, moved);

    // Keep unticked photos in place after reordered reel photos
    const unticked = photos.filter((p) => !p.inReel);
    onChangePhotos([...reorderedReel, ...unticked]);
  };

  const handleAnalyzeWithAi = async () => {
    if (reelPhotos.length === 0) {
      setErrorMessage('Tick at least 3 reel photos first so Google AI Studio can inspect them.');
      return;
    }

    playClickTick();
    setAnalyzing(true);
    setErrorMessage('');
    setStatusMessage('Sending 512 pixel previews to Google AI Studio...');

    try {
      const encoded = reelPhotos.map((photo, index) => ({
        index,
        ...encodePhotoForAi(photo),
      }));

      const res = await fetch('/api/analyze-photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images: encoded }),
      });

      if (!res.ok) {
        throw new Error('Request failed');
      }

      const data = (await res.json()) as {
        items?: Array<{ index: number; room_name: string; detail: string; flag: string }>;
        order?: number[];
      };

      if (!Array.isArray(data.items) || data.items.length === 0) {
        throw new Error('Invalid response');
      }

      const validFlags = new Set<PhotoQualityFlag>(['good', 'dark', 'blurry', 'tilted']);
      const updatedReel = reelPhotos.map((photo, idx) => {
        const match = data.items?.find((it) => it.index === idx);
        if (!match) return photo;
        const cleanRoom = String(match.room_name || photo.roomName)
          .replace(/[—–]/g, ' ')
          .trim()
          .split(/\s+/)
          .slice(0, 3)
          .join(' ');
        const cleanDetail = String(match.detail || '')
          .replace(/[—–]/g, ', ')
          .trim()
          .split(/\s+/)
          .slice(0, 8)
          .join(' ');
        const flagVal = String(match.flag || '').toLowerCase() as PhotoQualityFlag;
        return {
          ...photo,
          roomName: cleanRoom || photo.roomName,
          detail: cleanDetail,
          flag: validFlags.has(flagVal) ? flagVal : 'good',
        };
      });

      // Apply recommended walkthrough order if valid permutation
      let orderedReel = updatedReel;
      if (Array.isArray(data.order) && data.order.length === updatedReel.length) {
        const seen = new Set<number>();
        const validOrder = data.order.every(
          (i) => typeof i === 'number' && i >= 0 && i < updatedReel.length && !seen.has(i) && seen.add(i)
        );
        if (validOrder) {
          orderedReel = data.order.map((i) => updatedReel[i]);
        }
      }

      const unticked = photos.filter((p) => !p.inReel);
      onChangePhotos([...orderedReel, ...unticked]);
      setStatusMessage('Google AI Studio named each room, noted visible details, flagged quality, and set the walk order.');
    } catch {
      // Exact fallback message required by prompt without altering existing names/order
      setErrorMessage('Type the room names yourself');
      setStatusMessage('');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-9 text-center transition-colors cursor-pointer ${
          isDragging
            ? 'border-[var(--accent-brass)] bg-[#D4AF6A]/10'
            : 'border-[var(--border-teal)] bg-[var(--bg-base)]/65 hover:border-[var(--accent-brass)]/70'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-panel)] text-[var(--accent-brass)]">
          {processingFiles ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
        </div>
        <p className="font-display text-base font-semibold text-[var(--text-ivory)]">
          {processingFiles ? 'Applying local auto light fix...' : 'Drop up to 20 JPEG or PNG home photos here'}
        </p>
        <p className="mt-1 text-xs text-[var(--text-soft)]">
          Or click to browse. Auto light balances brightness and white balance locally without adding anything.
        </p>
        <p className="font-mono-label mt-2 text-xs text-[var(--accent-brass)] tabular-nums">
          {photos.length} of 20 photos uploaded · {reelPhotos.length} ticked for reel (need 3 to 8)
        </p>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 px-4 py-2.5 text-xs text-[var(--text-soft)]">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-[var(--accent-brass)]/60 bg-[#D4AF6A]/10 px-4 py-2.5 text-xs font-medium text-[var(--text-ivory)]">
          {errorMessage}
        </div>
      )}

      {/* Thumbnail Grid */}
      {photos.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-soft)]">
              Hold down on any photo thumbnail to peek at the untouched original.
            </p>
            <button
              type="button"
              onClick={() => void handleAnalyzeWithAi()}
              disabled={analyzing || reelPhotos.length === 0}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--accent-brass)]/70 bg-[#D4AF6A]/12 px-4 py-2 text-xs font-semibold text-[var(--text-ivory)] transition-colors hover:bg-[#D4AF6A]/22 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-brass)]" /> : <Sparkles className="h-3.5 w-3.5 text-[var(--accent-brass)]" />}
              <span>{analyzing ? 'Google AI Studio is looking...' : 'Google AI Studio, look at my photos'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((photo) => {
              const isHolding = holdingId === photo.id;
              const previewSrc = isHolding ? photo.originalUrl : getActivePhotoUrl(photo);

              return (
                <div
                  key={photo.id}
                  className={`flex flex-col overflow-hidden rounded-2xl border bg-[var(--bg-base)] transition-colors ${
                    photo.inReel ? 'border-[var(--accent-brass)]/65' : 'border-[var(--border-teal)]'
                  }`}
                >
                  {/* Hold-to-compare preview */}
                  <div
                    className="relative aspect-[4/3] w-full select-none overflow-hidden bg-[#0A2224]"
                    onPointerDown={() => setHoldingId(photo.id)}
                    onPointerUp={() => setHoldingId(null)}
                    onPointerLeave={() => setHoldingId(null)}
                    onPointerCancel={() => setHoldingId(null)}
                  >
                    <img
                      src={previewSrc}
                      alt={photo.roomName}
                      draggable={false}
                      className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute top-2 left-2 rounded-lg bg-[var(--bg-base)]/82 px-2.5 py-1 text-[11px] font-medium text-[var(--text-ivory)]">
                      {isHolding ? 'Original (holding)' : photo.useAutoLight ? 'Auto light' : 'Original'}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removePhoto(photo.id);
                      }}
                      aria-label={`Remove ${photo.roomName}`}
                      className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--bg-base)]/80 text-[var(--text-soft)] transition-colors hover:bg-[var(--bg-base)] hover:text-[var(--text-ivory)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <div className="pointer-events-none absolute right-2 bottom-2 flex items-center gap-1 rounded-md bg-[var(--bg-base)]/75 px-2 py-0.5 text-[10px] text-[var(--text-soft)]">
                      <Eye className="h-3 w-3" />
                      <span>Hold for original</span>
                    </div>
                  </div>

                  <button type="button" aria-expanded={comparisonId === photo.id}
                    onClick={() => setComparisonId(comparisonId === photo.id ? null : photo.id)}
                    className="m-2 self-start rounded-lg px-2 py-1 text-xs font-semibold text-[var(--accent-brass)]">
                    {comparisonId === photo.id ? 'Hide comparison' : 'Compare lighting'}
                  </button>
                  {comparisonId === photo.id && (
                    <div className="grid grid-cols-2 gap-1 px-2 text-center text-xs text-[var(--text-soft)]">
                      <figure><img className="aspect-[4/3] w-full rounded object-cover" src={photo.originalUrl} alt="" /><figcaption>Original</figcaption></figure>
                      <figure><img className="aspect-[4/3] w-full rounded object-cover" src={photo.fixedUrl} alt="" /><figcaption>Auto light</figcaption></figure>
                    </div>
                  )}
                  {/* Controls */}
                  <div className="flex flex-1 flex-col gap-3 p-3.5">
                    {/* Auto light / Original switch */}
                    <div className="grid grid-cols-2 rounded-lg border border-[var(--border-teal)] bg-[var(--bg-panel)] p-0.5">
                      <button
                        type="button"
                        onClick={() => toggleAutoLight(photo.id, true)}
                        className={`rounded-md py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          photo.useAutoLight
                            ? 'bg-[#D4AF6A] text-[#071A1C]'
                            : 'text-[var(--text-soft)] hover:text-[var(--text-ivory)]'
                        }`}
                      >
                        Auto light
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleAutoLight(photo.id, false)}
                        className={`rounded-md py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          !photo.useAutoLight
                            ? 'bg-[#D4AF6A] text-[#071A1C]'
                            : 'text-[var(--text-soft)] hover:text-[var(--text-ivory)]'
                        }`}
                      >
                        Original
                      </button>
                    </div>

                    {/* Room name */}
                    <div>
                      <label className="mb-1 block text-[11px] text-[var(--text-soft)]">Room name</label>
                      <input
                        type="text"
                        value={photo.roomName}
                        onChange={(e) => updateRoomName(photo.id, e.target.value)}
                        placeholder="e.g. Living room"
                        className="w-full rounded-lg border border-[var(--border-teal)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs text-[var(--text-ivory)] focus:border-[var(--accent-brass)] focus:outline-none"
                      />
                    </div>

                    {/* AI detail & quality flag if inspected */}
                    {(photo.detail || photo.flag) && (
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[var(--text-soft)]">
                        <span className="truncate">{photo.detail || 'Inspected'}</span>
                        {photo.flag && (
                          <span className={`font-mono-label uppercase ${FLAG_STYLES[photo.flag]}`}>
                            {photo.flag}
                          </span>
                        )}
                      </div>
                    )}

                    {/* In reel tick */}
                    <label className="mt-auto flex items-center justify-between border-t border-[var(--border-teal)]/50 pt-2.5 text-xs text-[var(--text-ivory)] cursor-pointer">
                      <span>In reel</span>
                      <input
                        type="checkbox"
                        checked={photo.inReel}
                        onChange={() => toggleInReel(photo.id)}
                        className="h-4 w-4 accent-[#D4AF6A] cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Ordered Reel Photos List */}
      {reelPhotos.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)]/75 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-sm font-semibold text-[var(--text-ivory)]">
              Reel photos order ({reelPhotos.length})
            </h4>
            <span className="text-xs text-[var(--text-soft)]">
              {reelCountValid ? 'Ready for a 30 second walkthrough' : 'Tick between 3 and 8 photos'}
            </span>
          </div>

          <div className="space-y-2">
            {reelPhotos.map((photo, idx) => (
              <div
                key={photo.id}
                className="flex items-center gap-3 rounded-xl border border-[var(--border-teal)]/70 bg-[var(--bg-panel)] px-3 py-2"
              >
                <span className="font-mono-label w-6 text-center text-xs font-semibold text-[var(--accent-brass)] tabular-nums">
                  {idx + 1}
                </span>
                <img
                  src={getActivePhotoUrl(photo)}
                  alt={photo.roomName}
                  className="h-11 w-14 shrink-0 rounded-lg object-cover border border-[var(--border-teal)]"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--text-ivory)]">{photo.roomName}</p>
                  <p className="truncate text-xs text-[var(--text-soft)]">
                    {photo.useAutoLight ? 'Auto light' : 'Original'}
                    {photo.detail ? ` · ${photo.detail}` : ''}
                    {photo.flag ? ` · ${photo.flag}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveReelPhoto(idx, -1)}
                    aria-label="Move photo up"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-teal)] bg-[var(--bg-base)] text-[var(--text-ivory)] transition-colors hover:border-[var(--accent-brass)] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === reelPhotos.length - 1}
                    onClick={() => moveReelPhoto(idx, 1)}
                    aria-label="Move photo down"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-teal)] bg-[var(--bg-base)] text-[var(--text-ivory)] transition-colors hover:border-[var(--accent-brass)] disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-teal)]/60 pt-4">
        <p className="text-xs text-[var(--text-soft)]">
          {reelPhotos.length < 3
            ? `Upload and tick at least ${3 - reelPhotos.length} more photo${3 - reelPhotos.length === 1 ? '' : 's'} (3 to 8 required).`
            : reelPhotos.length > 8
            ? 'Untick extra photos so at most 8 are in the reel.'
            : 'Every preview, price card, video export and zip download uses your chosen Auto light or Original version.'}
        </p>

        <button
          type="button"
          disabled={!reelCountValid}
          onClick={onComplete}
          className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-2.5 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Check className="h-4 w-4" />
          <span>{isDone ? 'Photos updated' : 'Use these photos'}</span>
        </button>
      </div>
    </div>
  );
}
