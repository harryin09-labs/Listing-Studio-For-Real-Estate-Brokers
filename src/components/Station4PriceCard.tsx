import { useEffect, useRef, useState } from 'react';
import { Check, Download } from 'lucide-react';
import {
  LookTheme,
  PhotoItem,
  PriceCardBgMode,
  PriceCardData,
  PriceCardSettings,
} from '../types';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  renderPriceCard,
} from '../utils/priceCardRenderer';
import { playClickTick } from '../utils/sound';

interface Station4PriceCardProps {
  data: PriceCardData;
  settings: PriceCardSettings;
  reelPhotos: PhotoItem[];
  isDone: boolean;
  onChangeData: (next: PriceCardData) => void;
  onChangeSettings: (next: PriceCardSettings) => void;
  onComplete: () => void;
}

export default function Station4PriceCard({
  data,
  settings,
  reelPhotos,
  isDone,
  onChangeData,
  onChangeSettings,
  onComplete,
}: Station4PriceCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [downloadMsg, setDownloadMsg] = useState('');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      renderPriceCard(ctx, {
        data,
        settings,
        reelPhotos,
      });
    };

    draw();
    // Redraw once Google Fonts finish loading so Outfit/DM Sans/IBM Plex Mono render crisply
    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(draw);
    }
  }, [data, settings, reelPhotos]);

  const updateFact = (idx: 0 | 1 | 2, val: string) => {
    const nextFacts: [string, string, string] = [...data.facts] as [string, string, string];
    nextFacts[idx] = val;
    onChangeData({ ...data, facts: nextFacts });
  };

  const handleDownloadPng = () => {
    playClickTick();
    setDownloadMsg('');
    const canvas = canvasRef.current;
    if (!canvas) return;

    try {
      canvas.toBlob((blob) => {
        if (!blob) {
          setDownloadMsg('Could not create PNG image. Please allow downloads in your browser and try again.');
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'listing-price-card.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setDownloadMsg('Price card PNG downloaded (1080 x 1920).');
        onComplete();
      }, 'image/png');
    } catch {
      setDownloadMsg('Your browser blocked the download. Please allow downloads for this site and try again.');
    }
  };

  const looks: Array<{ id: LookTheme; label: string }> = [
    { id: 'teal', label: 'Teal' },
    { id: 'ivory', label: 'Ivory' },
    { id: 'dusk', label: 'Dusk' },
  ];

  const bgModes: Array<{ id: PriceCardBgMode; label: string; disabled: boolean }> = [
    { id: 'collage', label: 'Collage', disabled: reelPhotos.length < 3 },
    { id: 'photo', label: 'Photo', disabled: reelPhotos.length < 1 },
    { id: 'plain', label: 'Plain', disabled: false },
  ];

  const inputClass =
    'w-full rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] px-3 py-2 text-sm text-[var(--text-ivory)] focus:border-[var(--accent-brass)] focus:outline-none';

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* Left: Scaled 1080 x 1920 Preview */}
      <div className="flex flex-col items-center gap-4">
        <div className="w-full max-w-[290px] overflow-hidden rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)] shadow-xl">
          <canvas
            ref={canvasRef}
            width={CARD_WIDTH}
            height={CARD_HEIGHT}
            role="img"
            aria-label={`Price card preview for ${data.line}, ${data.price}`}
            className="block aspect-[9/16] w-full h-auto"
          />
        </div>
        <button
          type="button"
          onClick={handleDownloadPng}
          className="inline-flex w-full max-w-[290px] items-center justify-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-2.5 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>Download PNG</span>
        </button>
        {downloadMsg && (
          <p role="status" className="text-center text-xs text-[var(--text-soft)]">{downloadMsg}</p>
        )}
      </div>

      {/* Right: Look, Background & Editable Values */}
      <div className="min-w-0 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--text-soft)]">Look</span>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] p-1">
              {looks.map((look) => (
                <button
                  key={look.id}
                  type="button"
                  onClick={() => {
                    playClickTick();
                    onChangeSettings({ ...settings, look: look.id });
                  }}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    settings.look === look.id
                      ? 'bg-[#D4AF6A] text-[#071A1C]'
                      : 'text-[var(--text-soft)] hover:text-[var(--text-ivory)]'
                  }`}
                >
                  {look.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-[var(--text-soft)]">Background</span>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] p-1">
              {bgModes.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  disabled={mode.disabled}
                  onClick={() => {
                    playClickTick();
                    onChangeSettings({ ...settings, bgMode: mode.id });
                  }}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-colors disabled:opacity-35 cursor-pointer ${
                    settings.bgMode === mode.id
                      ? 'bg-[#D4AF6A] text-[#071A1C]'
                      : 'text-[var(--text-soft)] hover:text-[var(--text-ivory)]'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Photo selector & Photo strength slider */}
        {settings.bgMode !== 'plain' && reelPhotos.length > 0 && (
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-[var(--border-teal)]/80 bg-[var(--bg-base)]/65 p-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--text-soft)]">
                <label htmlFor="photo-strength-slider">Photo strength</label>
                <span className="font-mono-label text-[var(--accent-brass)] tabular-nums">
                  {settings.photoStrength}%
                </span>
              </div>
              <input
                id="photo-strength-slider"
                type="range"
                min={10}
                max={50}
                step={1}
                value={settings.photoStrength}
                onChange={(e) =>
                  onChangeSettings({ ...settings, photoStrength: Number(e.target.value) })
                }
                className="brass-range w-full"
              />
            </div>

            {settings.bgMode === 'photo' && (
              <div>
                <label htmlFor="price-card-photo-pick" className="mb-1.5 block text-xs text-[var(--text-soft)]">
                  Chosen reel photo
                </label>
                <select
                  id="price-card-photo-pick"
                  value={settings.selectedPhotoIndex}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, selectedPhotoIndex: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-[var(--border-teal)] bg-[var(--bg-panel)] px-3 py-2 text-xs text-[var(--text-ivory)] focus:border-[var(--accent-brass)] focus:outline-none"
                >
                  {reelPhotos.map((p, i) => (
                    <option key={p.id} value={i}>
                      Photo {i + 1}: {p.roomName}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* Editable card values */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label htmlFor="pc-tag" className="mb-1 block text-xs text-[var(--text-soft)]">
              Tag pill
            </label>
            <input
              id="pc-tag"
              type="text"
              value={data.tag}
              onChange={(e) => onChangeData({ ...data, tag: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="pc-price" className="mb-1 block text-xs text-[var(--text-soft)]">
              Price
            </label>
            <input
              id="pc-price"
              type="text"
              value={data.price}
              onChange={(e) => onChangeData({ ...data, price: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="pc-line" className="mb-1 block text-xs text-[var(--text-soft)]">
              Home line
            </label>
            <input
              id="pc-line"
              type="text"
              value={data.line}
              onChange={(e) => onChangeData({ ...data, line: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="pc-fact-1" className="mb-1 block text-xs text-[var(--text-soft)]">
              Fact column 1
            </label>
            <input
              id="pc-fact-1"
              type="text"
              value={data.facts[0]}
              onChange={(e) => updateFact(0, e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="pc-fact-2" className="mb-1 block text-xs text-[var(--text-soft)]">
              Fact column 2
            </label>
            <input
              id="pc-fact-2"
              type="text"
              value={data.facts[1]}
              onChange={(e) => updateFact(1, e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="pc-fact-3" className="mb-1 block text-xs text-[var(--text-soft)]">
              Fact column 3
            </label>
            <input
              id="pc-fact-3"
              type="text"
              value={data.facts[2]}
              onChange={(e) => updateFact(2, e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="pc-cta" className="mb-1 block text-xs text-[var(--text-soft)]">
              Call to action (split at first comma)
            </label>
            <input
              id="pc-cta"
              type="text"
              value={data.cta}
              onChange={(e) => onChangeData({ ...data, cta: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-teal)]/60 pt-4">
          <p className="text-xs text-[var(--text-soft)]">
            This exact card also plays as the closing end card of your reel.
          </p>
          <button
            type="button"
            onClick={onComplete}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--accent-brass)] bg-[#D4AF6A]/15 px-4 py-2 text-xs font-semibold text-[var(--text-ivory)] transition-colors hover:bg-[#D4AF6A]/25 whitespace-nowrap cursor-pointer"
          >
            <Check className="h-4 w-4 text-[var(--accent-brass)]" />
            <span>{isDone ? 'Price card saved' : 'Use this price card'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
