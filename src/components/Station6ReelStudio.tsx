import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Film,
  Loader2,
  Pause,
  Play,
} from 'lucide-react';
import {
  ExportedReel,
  ListingKit,
  LookTheme,
  MusicMood,
  PhotoItem,
  PriceCardSettings,
  ReelMotion,
  ReelPage,
  VoiceState,
} from '../types';
import { getActivePhotoUrl } from '../utils/lightFix';
import { renderPriceCard, CARD_HEIGHT, CARD_WIDTH } from '../utils/priceCardRenderer';
import { scheduleReelAudio } from '../utils/reelAudio';
import {
  computeReelTimeline,
  REEL_HEIGHT,
  REEL_WIDTH,
  renderReelFrame,
} from '../utils/reelRenderer';
import { playClickTick } from '../utils/sound';

interface Station6ReelStudioProps {
  kit: ListingKit;
  locality: string;
  reelPhotos: PhotoItem[];
  look: LookTheme;
  music: MusicMood;
  priceCardSettings: PriceCardSettings;
  voiceState: VoiceState;
  exportedReel: ExportedReel | null;
  replaySignal: number;
  active: boolean;
  onChangeLook: (look: LookTheme) => void;
  onChangeMusic: (music: MusicMood) => void;
  onUpdatePage: (index: number, nextPage: ReelPage) => void;
  onExportComplete: (exported: ExportedReel) => void;
}

const MOTIONS: ReelMotion[] = ['push-in', 'pull-out', 'pan-left', 'pan-right', 'rise'];

function MiniEndCardThumb({
  kit,
  settings,
  reelPhotos,
  look,
}: {
  kit: ListingKit;
  settings: PriceCardSettings;
  reelPhotos: PhotoItem[];
  look: LookTheme;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    renderPriceCard(ctx, {
      data: kit.price_card,
      settings: { ...settings, look },
      reelPhotos,
    });
  }, [kit.price_card, settings, reelPhotos, look]);

  return (
    <canvas
      ref={ref}
      width={CARD_WIDTH}
      height={CARD_HEIGHT}
      className="block h-[160px] w-[112px] object-cover"
    />
  );
}

export default function Station6ReelStudio({
  kit,
  locality,
  reelPhotos,
  look,
  music,
  priceCardSettings,
  voiceState,
  exportedReel,
  replaySignal,
  active,
  onChangeLook,
  onChangeMusic,
  onUpdatePage,
  onExportComplete,
}: Station6ReelStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportError, setExportError] = useState('');
  const [downloadMsg, setDownloadMsg] = useState('');

  const rafRef = useRef<number | null>(null);
  const playStartWallRef = useRef<number>(0);
  const playStartOffsetRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);

  const { timings, totalDuration } = useMemo(() => computeReelTimeline(kit.reel), [kit.reel]);
  const showAiVoicePill = voiceState.mode !== 'none' && voiceState.isAiVoice;
  const activeVoiceBuffer = voiceState.mode !== 'none' ? voiceState.audioBuffer : null;

  // Keep selectedIndex in bounds when page count changes
  useEffect(() => {
    if (selectedIndex >= kit.reel.length) {
      setSelectedIndex(Math.max(0, kit.reel.length - 1));
    }
  }, [kit.reel.length, selectedIndex]);

  const drawAtTime = useCallback(
    (t: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderReelFrame(ctx, {
        time: t,
        kit,
        reelPhotos,
        look,
        locality,
        priceCardSettings,
        showAiVoicePill,
      });
    },
    [kit, reelPhotos, look, locality, priceCardSettings, showAiVoicePill]
  );

  // Stop live preview playback cleanly
  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (stopAudioRef.current) {
      stopAudioRef.current();
      stopAudioRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  // Redraw static frame whenever props or scrubbed time change while paused
  useEffect(() => {
    if (active && !isPlaying && !isExporting) {
      drawAtTime(currentTime);
      if (document.fonts && document.fonts.ready) {
        void document.fonts.ready.then(() => drawAtTime(currentTime));
      }
    }
  }, [active, currentTime, drawAtTime, isPlaying, isExporting]);

  // Cleanup audio/rAF on unmount
  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  const startPlaybackFrom = useCallback(
    (startSec: number) => {
      if (isExporting) return;
      stopPlayback();

      const offset = startSec >= totalDuration - 0.08 ? 0 : Math.max(0, startSec);
      setCurrentTime(offset);
      setIsPlaying(true);

      // Start synchronized Web Audio preview
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          if (ctx.state === 'suspended') void ctx.resume();
          audioCtxRef.current = ctx;
          stopAudioRef.current = scheduleReelAudio({
            ctx,
            destination: ctx.destination,
            mood: music,
            reel: kit.reel,
            voiceBuffer: activeVoiceBuffer,
            offsetSeconds: offset,
          });
        }
      } catch {
        // Continue silent visual preview if AudioContext fails
      }

      playStartWallRef.current = performance.now();
      playStartOffsetRef.current = offset;

      const step = () => {
        const elapsed = (performance.now() - playStartWallRef.current) / 1000;
        const t = playStartOffsetRef.current + elapsed;

        if (t >= totalDuration) {
          drawAtTime(totalDuration - 0.001);
          setCurrentTime(totalDuration);
          stopPlayback();
          return;
        }

        drawAtTime(t);
        setCurrentTime(t);
        rafRef.current = requestAnimationFrame(step);
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [activeVoiceBuffer, drawAtTime, isExporting, kit.reel, music, stopPlayback, totalDuration]
  );

  useEffect(() => { if (!active) stopPlayback(); }, [active, stopPlayback]);

  // Replay reel automatically whenever Station 3 "Ask Google AI Studio to change anything" completes
  const lastReplayRef = useRef(replaySignal);
  useEffect(() => {
    if (active && replaySignal > lastReplayRef.current) {
      lastReplayRef.current = replaySignal;
      startPlaybackFrom(0);
    }
  }, [active, replaySignal, startPlaybackFrom]);

  const togglePlayPause = () => {
    playClickTick();
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlaybackFrom(currentTime);
    }
  };

  const handleScrub = (val: number) => {
    if (isPlaying) stopPlayback();
    setCurrentTime(val);
    const match = timings.findIndex((t) => val >= t.start && val < t.end);
    if (match !== -1) setSelectedIndex(match);
  };

  const selectTimelineCard = (index: number) => {
    playClickTick();
    if (isPlaying) stopPlayback();
    setSelectedIndex(index);
    const t = timings[index]?.start ?? 0;
    // Jump slightly past the 0.4s crossfade so user sees the selected page crisply
    const previewT = index === 0 ? Math.min(t + 1.35, totalDuration - 0.05) : Math.min(t + 0.5, totalDuration - 0.05);
    setCurrentTime(previewT);
  };

  // Export 1080 x 1920 reel video via canvas.captureStream(30) + single AudioContext MediaStreamDestination
  const handleExportReel = async () => {
    playClickTick();
    stopPlayback();
    setExportError('');
    setDownloadMsg('');

    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setExportError('Video recording is not supported in this browser. Try Chrome or Edge on desktop.');
      return;
    }

    setIsExporting(true);
    setExportProgress(0);

    try {
      // Wait for all fonts before recording
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      // Draw frame 0 first so the stream starts clean
      drawAtTime(0);

      // Prefer video/mp4 if supported, else video/webm
      const mimeOptions: Array<{ mime: string; ext: 'mp4' | 'webm' }> = [
        { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
        { mime: 'video/mp4', ext: 'mp4' },
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
        { mime: 'video/webm', ext: 'webm' },
      ];
      const chosen = mimeOptions.find((o) => MediaRecorder.isTypeSupported(o.mime)) ?? {
        mime: '',
        ext: 'webm' as const,
      };

      // Capture canvas stream at 30fps BEFORE recording
      const videoStream = canvas.captureStream(30);

      // Mix voice, music, and whooshes through ONE AudioContext into MediaStreamDestination
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const exportAudioCtx = new AudioCtx();
      if (exportAudioCtx.state === 'suspended') {
        await exportAudioCtx.resume();
      }
      const mediaDest = exportAudioCtx.createMediaStreamDestination();

      // Add audio track(s) to the captured stream BEFORE MediaRecorder starts
      mediaDest.stream.getAudioTracks().forEach((track) => {
        videoStream.addTrack(track);
      });

      const recorder = chosen.mime
        ? new MediaRecorder(videoStream, {
            mimeType: chosen.mime,
            videoBitsPerSecond: 6_500_000,
          })
        : new MediaRecorder(videoStream);

      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const recordingDone = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          const finalMime = recorder.mimeType || chosen.mime || 'video/webm';
          resolve(new Blob(chunks, { type: finalMime }));
        };
        recorder.onerror = () => reject(new Error('MediaRecorder stopped unexpectedly.'));
      });

      const stopScheduledAudio = scheduleReelAudio({
        ctx: exportAudioCtx,
        destination: mediaDest,
        mood: music,
        reel: kit.reel,
        voiceBuffer: activeVoiceBuffer,
        offsetSeconds: 0,
      });

      recorder.start(250);
      const startWall = performance.now();

      await new Promise<void>((resolve) => {
        const renderLoop = () => {
          const elapsed = (performance.now() - startWall) / 1000;
          const clamped = Math.min(totalDuration - 0.001, elapsed);
          drawAtTime(clamped);
          setCurrentTime(clamped);
          setExportProgress(Math.min(99, Math.round((elapsed / totalDuration) * 100)));

          if (elapsed >= totalDuration) {
            resolve();
            return;
          }
          requestAnimationFrame(renderLoop);
        };
        requestAnimationFrame(renderLoop);
      });

      stopScheduledAudio();
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      const blob = await recordingDone;
      videoStream.getTracks().forEach((t) => t.stop());
      await exportAudioCtx.close();

      if (exportedReel?.url) {
        URL.revokeObjectURL(exportedReel.url);
      }

      const url = URL.createObjectURL(blob);
      const ext: 'mp4' | 'webm' = (blob.type || chosen.mime).includes('mp4') ? 'mp4' : 'webm';

      setExportProgress(100);
      onExportComplete({
        blob,
        url,
        mimeType: blob.type || chosen.mime || 'video/webm',
        extension: ext,
      });
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Could not export the reel. Keep this tab visible and try again.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadReel = () => {
    if (!exportedReel) return;
    playClickTick();
    setDownloadMsg('');
    try {
      const a = document.createElement('a');
      a.href = exportedReel.url;
      a.download = `listing-walkthrough-reel.${exportedReel.extension}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setDownloadMsg(`Downloading listing-walkthrough-reel.${exportedReel.extension}`);
    } catch {
      setDownloadMsg('Your browser blocked the download. Please allow downloads for this site.');
    }
  };

  const selectedPage = kit.reel[selectedIndex] ?? kit.reel[0];
  const updateSelected = (patch: Partial<ReelPage>) => {
    if (!selectedPage) return;
    onUpdatePage(selectedIndex, { ...selectedPage, ...patch });
  };

  const inputClass =
    'w-full min-w-0 box-border rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-ivory)] focus:border-[var(--accent-brass)] focus:outline-none';

  return (
    <div className="box-border grid w-full min-w-0 grid-cols-1 gap-6 min-[960px]:grid-cols-[300px_minmax(0,1fr)]">
      {/* LEFT COLUMN (300px on >=960px): Preview, Controls, Look/Music, Export */}
      <div className="box-border flex min-w-0 flex-col gap-4">
        {/* 9:16 Preview Canvas */}
        <div className="mx-auto w-full max-w-[270px] overflow-hidden rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)] shadow-2xl">
          <canvas
            ref={canvasRef}
            width={REEL_WIDTH}
            height={REEL_HEIGHT}
            role="img"
            aria-label="Vertical reel preview"
            className="block aspect-[9/16] w-full h-auto"
          />
        </div>

        {/* Play / Pause + Scrub Bar + Time */}
        <div className="box-border flex min-w-0 items-center gap-3 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] px-3.5 py-2.5">
          <button
            type="button"
            disabled={isExporting}
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#D4AF6A] text-[#071A1C] transition-colors hover:bg-[#E2C17F] disabled:opacity-45 cursor-pointer"
          >
            {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          </button>

          <input
            type="range"
            min={0}
            max={totalDuration}
            step={0.05}
            disabled={isExporting}
            value={Math.min(currentTime, totalDuration)}
            onChange={(e) => handleScrub(Number(e.target.value))}
            aria-label="Reel timeline scrubber"
            className="brass-range min-w-0 flex-1"
          />

          <span className="font-mono-label shrink-0 text-xs text-[var(--text-soft)] tabular-nums">
            {currentTime.toFixed(1)}s / {totalDuration.toFixed(1)}s
          </span>
        </div>

        {/* Export Box */}
        <div className="box-border min-w-0 space-y-3 rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)] p-4">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => void handleExportReel()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-3 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] disabled:opacity-60 cursor-pointer"
          >
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
            <span>{isExporting ? `Rendering reel (${exportProgress}%)` : 'Export the reel'}</span>
          </button>

          {isExporting && (
            <div className="space-y-1.5">
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-panel)]">
                <div
                  className="h-full rounded-full bg-[#D4AF6A] transition-all duration-150"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
              <p className="text-center text-xs text-[var(--accent-brass)]">
                Keep this tab on screen while it records
              </p>
            </div>
          )}

          <p className="text-xs text-[var(--text-soft)]">Keep this tab visible during export. The browser selects MP4 or WebM based on its recording support.</p>
          {exportError && (
            <p role="alert" className="text-xs text-[var(--signal-error)]">{exportError}</p>
          )}

          {exportedReel && !isExporting && (
            <div className="space-y-3 border-t border-[var(--border-teal)]/60 pt-3">
              <video
                controls
                playsInline
                src={exportedReel.url}
                className="mx-auto max-h-[300px] w-full rounded-xl border border-[var(--border-teal)] bg-black"
              />
              <button
                type="button"
                onClick={handleDownloadReel}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-brass)] bg-[#D4AF6A]/15 px-4 py-2.5 text-xs font-semibold text-[var(--text-ivory)] transition-colors hover:bg-[#D4AF6A]/25 cursor-pointer"
              >
                <Download className="h-4 w-4 text-[var(--accent-brass)]" />
                <span>Download reel (.{exportedReel.extension})</span>
              </button>
              {downloadMsg && (
                <p className="text-center text-xs text-[var(--text-soft)]">{downloadMsg}</p>
              )}
            </div>
          )}
        </div>
        {/* Look and Music Pickers */}
        <div className="box-border grid min-w-0 grid-cols-1 gap-3 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] p-3.5">
          <div className="min-w-0">
            <span className="mb-1.5 block text-xs font-medium text-[var(--text-soft)]">Look</span>
            <div className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--border-teal)] bg-[var(--bg-panel)] p-1">
              {(['teal', 'ivory', 'dusk'] as LookTheme[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  disabled={isExporting}
                  onClick={() => {
                    playClickTick();
                    onChangeLook(l);
                  }}
                  className={`rounded-md py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    look === l ? 'bg-[#D4AF6A] text-[#071A1C]' : 'text-[var(--text-soft)] hover:text-[var(--text-ivory)]'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            <span className="mb-1.5 block text-xs font-medium text-[var(--text-soft)]">Music</span>
            <div className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--border-teal)] bg-[var(--bg-panel)] p-1">
              {(['calm', 'bright', 'luxe', 'off'] as MusicMood[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={isExporting}
                  onClick={() => {
                    playClickTick();
                    onChangeMusic(m);
                  }}
                  className={`rounded-md py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    music === m ? 'bg-[#D4AF6A] text-[#071A1C]' : 'text-[var(--text-soft)] hover:text-[var(--text-ivory)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* RIGHT COLUMN (1fr, min-w-0): Sideways Timeline Strip + Page Editor Card */}
      <div className="box-border flex min-w-0 flex-col gap-5">
        {/* Timeline Strip */}
        <div className="box-border min-w-0 rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h4 className="font-display text-sm font-semibold text-[var(--text-ivory)]">
              Reel timeline ({kit.reel.length} pages)
            </h4>
            <span className="font-mono-label text-xs text-[var(--accent-brass)] tabular-nums">
              {totalDuration.toFixed(1)}s total
            </span>
          </div>

          <div className="flex w-full min-w-0 gap-3 overflow-x-auto pb-2">
            {kit.reel.map((page, idx) => {
              const selected = idx === selectedIndex;
              const photoItem = page.photo > 0 ? reelPhotos[page.photo - 1] : null;
              return (
                <button
                  key={`${page.page}-${idx}`}
                  type="button"
                  onClick={() => selectTimelineCard(idx)}
                  className={`box-border flex w-[112px] shrink-0 flex-col overflow-hidden rounded-xl border bg-[var(--bg-panel)] text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--accent-brass)] ring-1 ring-[var(--accent-brass)]'
                      : 'border-[var(--border-teal)] hover:border-[var(--accent-brass)]/60'
                  }`}
                >
                  <div className="relative h-[160px] w-[112px] overflow-hidden bg-[var(--bg-base)]">
                    {page.photo === 0 ? (
                      <MiniEndCardThumb
                        kit={kit}
                        settings={priceCardSettings}
                        reelPhotos={reelPhotos}
                        look={look}
                      />
                    ) : photoItem ? (
                      <img
                        src={getActivePhotoUrl(photoItem)}
                        alt={page.label}
                        className="block h-[160px] w-[112px] object-cover"
                      />
                    ) : (
                      <div className="flex h-[160px] w-[112px] items-center justify-center text-xs text-[var(--text-soft)]">
                        Photo {page.photo}
                      </div>
                    )}
                    <span className="font-mono-label absolute top-1.5 left-1.5 rounded bg-[var(--bg-base)]/85 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-brass)] tabular-nums">
                      P{idx + 1}
                    </span>
                  </div>

                  <div className="box-border w-[112px] p-2">
                    <p className="truncate text-xs font-semibold text-[var(--text-ivory)]">
                      {page.label || `Page ${idx + 1}`}
                    </p>
                    <p className="font-mono-label mt-0.5 truncate text-[10px] text-[var(--text-soft)] tabular-nums">
                      {page.seconds}s · {page.motion}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Page Editor Card */}
        {selectedPage && (
          <div className="box-border min-w-0 rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-display text-base font-semibold text-[var(--text-ivory)]">
                Edit page {selectedIndex + 1}
              </h4>
              <span className="font-mono-label text-xs text-[var(--accent-brass)]">
                {selectedPage.photo === 0 ? 'Price card end card' : `Photo ${selectedPage.photo}`}
              </span>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="pe-photo" className="mb-1 block text-xs text-[var(--text-soft)]">
                  Photo
                </label>
                <select
                  id="pe-photo"
                  value={selectedPage.photo}
                  onChange={(e) => updateSelected({ photo: Number(e.target.value) })}
                  className={inputClass}
                >
                  <option value={0}>0: Price card end card</option>
                  {reelPhotos.map((p, i) => (
                    <option key={p.id} value={i + 1}>
                      {i + 1}: {p.roomName}
                    </option>
                  ))}
                  {reelPhotos.length === 0 &&
                    [1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        Photo {n}
                      </option>
                    ))}
                </select>
              </div>

              <div className="min-w-0">
                <label htmlFor="pe-motion" className="mb-1 block text-xs text-[var(--text-soft)]">
                  Motion
                </label>
                <select
                  id="pe-motion"
                  value={selectedPage.motion}
                  onChange={(e) => updateSelected({ motion: e.target.value as ReelMotion })}
                  className={inputClass}
                >
                  {MOTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label htmlFor="pe-seconds" className="mb-1 block text-xs text-[var(--text-soft)]">
                  Seconds
                </label>
                <input
                  id="pe-seconds"
                  type="number"
                  min={1.5}
                  max={12}
                  step={0.1}
                  value={selectedPage.seconds}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (Number.isFinite(val)) {
                      updateSelected({ seconds: Math.max(1.5, Math.min(12, Math.round(val * 10) / 10)) });
                    }
                  }}
                  className={`${inputClass} font-mono-label tabular-nums`}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="pe-label" className="mb-1 block text-xs text-[var(--text-soft)]">
                  Label
                </label>
                <input
                  id="pe-label"
                  type="text"
                  value={selectedPage.label}
                  onChange={(e) => updateSelected({ label: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="min-w-0 sm:col-span-2">
                <label htmlFor="pe-onscreen" className="mb-1 block text-xs text-[var(--text-soft)]">
                  On screen text
                </label>
                <input
                  id="pe-onscreen"
                  type="text"
                  value={selectedPage.on_screen}
                  onChange={(e) => updateSelected({ on_screen: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="min-w-0 sm:col-span-2">
                <label htmlFor="pe-voice" className="mb-1 block text-xs text-[var(--text-soft)]">
                  Voice line (captions draw 3 words at a time)
                </label>
                <textarea
                  id="pe-voice"
                  rows={2}
                  value={selectedPage.voice}
                  onChange={(e) => updateSelected({ voice: e.target.value })}
                  className={`${inputClass} resize-y`}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
