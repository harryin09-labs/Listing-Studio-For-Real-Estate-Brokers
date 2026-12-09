import { useState } from 'react';
import JSZip from 'jszip';
import {
  Check,
  Download,
  FileArchive,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
} from 'lucide-react';
import {
  ExportedReel,
  HomeFacts,
  ListingKit,
  LookTheme,
  PhotoItem,
  PriceCardSettings,
  VoiceState,
} from '../types';
import { exportPhotoCanvasBlob } from '../utils/lightFix';
import { CARD_HEIGHT, CARD_WIDTH, renderPriceCard } from '../utils/priceCardRenderer';
import { playClickTick } from '../utils/sound';

interface Station7DownloadProps {
  facts: HomeFacts;
  reelPhotos: PhotoItem[];
  kit: ListingKit | null;
  look: LookTheme;
  priceCardSettings: PriceCardSettings;
  voiceState: VoiceState;
  exportedReel: ExportedReel | null;
  completedStations: boolean[];
  onComplete: () => void;
}

const PRE_POST_CHECKS = [
  'Owner approved',
  'Numbers match the facts',
  'Light fix only',
  'AI voice labelled if used',
  'Real contact number not 0000000000',
  'Watched once on a phone with sound',
];

function slugify(str: string): string {
  return (
    str
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'photo'
  );
}

export default function Station7Download({
  facts,
  reelPhotos,
  kit,
  look,
  priceCardSettings,
  voiceState,
  exportedReel,
  completedStations,
  onComplete,
}: Station7DownloadProps) {
  const [buildingZip, setBuildingZip] = useState(false);
  const [downloadNote, setDownloadNote] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [checkedBoxes, setCheckedBoxes] = useState<boolean[]>(
    () => PRE_POST_CHECKS.map(() => false)
  );

  const isAiVoiceLabelActive = voiceState.mode !== 'none' && voiceState.isAiVoice;

  const triggerBlobDownload = (blob: Blob, fileName: string) => {
    setDownloadError('');
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setDownloadNote(`Downloaded ${fileName}.`);
    } catch {
      setDownloadError(
        'Your browser blocked the download. Check the address bar for a blocked download icon and allow downloads for this page.'
      );
    }
  };

  const generatePriceCardBlob = async (): Promise<Blob> => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    const canvas = document.createElement('canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx || !kit) throw new Error('Price card is not ready yet.');

    renderPriceCard(ctx, {
      data: kit.price_card,
      settings: { ...priceCardSettings, look },
      reelPhotos,
    });

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode price card PNG.'));
      }, 'image/png');
    });
  };

  const buildCopyAndFaqText = (): string => {
    if (!kit) return '';
    const igCaption = isAiVoiceLabelActive && !kit.listing.instagram.trim().endsWith('Voice created with AI.')
      ? `${kit.listing.instagram.trim()}\n\nVoice created with AI.`
      : kit.listing.instagram.trim();

    const sections: string[] = [
      `LISTING KIT: ${kit.title}`,
      '',
      '=== PORTAL LISTING COPY ===',
      kit.listing.portal.trim(),
      '',
      '=== INSTAGRAM CAPTION ===',
      igCaption,
      '',
      '=== WHATSAPP MESSAGE ===',
      kit.listing.whatsapp.trim(),
      '',
      '=== 8 FREQUENTLY ASKED QUESTIONS ===',
      ...kit.faq.map((f, i) => `${i + 1}. ${f.q}\n   ${f.a}`),
      '',
      '=== FACT CHECK ===',
      ...kit.fact_check.map((fc) => `- ${fc.claim} (Source: ${fc.source})`),
      '',
      '=== REMOVED / LEFT OUT ===',
      ...(kit.removed.length > 0 ? kit.removed.map((r) => `- ${r}`) : ['- None']),
      '',
      '=== REEL SCRIPT PAGE BY PAGE ===',
      ...kit.reel.map(
        (p) =>
          `Page ${p.page} (${p.seconds}s, ${p.motion}, ${p.photo === 0 ? 'Price card end card' : `Photo ${p.photo}`})\n` +
          `  Label: ${p.label}\n` +
          `  On screen: ${p.on_screen}\n` +
          `  Voice: ${p.voice}`
      ),
    ];

    return sections.join('\n');
  };

  const handleDownloadFullZip = async () => {
    if (!kit) return;
    playClickTick();
    setBuildingZip(true);
    setDownloadError('');
    setDownloadNote('');

    try {
      const zip = new JSZip();

      // 1. Exported reel video (if recorded)
      if (exportedReel) {
        zip.file(`reel.${exportedReel.extension}`, exportedReel.blob);
      }

      // 2. Price card PNG
      const cardPng = await generatePriceCardBlob();
      zip.file('price-card.png', cardPng);

      // 3. Complete listing copy, 8 FAQs, fact check, removed list, and reel script
      zip.file('listing-kit-copy-and-script.txt', buildCopyAndFaqText());

      // 4. Voice audio file (if recorded or uploaded)
      if (voiceState.mode !== 'none' && voiceState.audioBlob) {
        const voiceName = voiceState.fileName || 'voice-audio.webm';
        zip.file(voiceName, voiceState.audioBlob);
      }

      // 5. Light fixed (active) reel photos numbered in order
      if (reelPhotos.length > 0) {
        const photosFolder = zip.folder('reel-photos');
        for (let i = 0; i < reelPhotos.length; i++) {
          const photo = reelPhotos[i];
          const blob = await exportPhotoCanvasBlob(photo);
          const num = String(i + 1).padStart(2, '0');
          photosFolder?.file(`${num}-${slugify(photo.roomName)}.jpg`, blob);
        }
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const fileSlug = slugify(`${facts.homeType}-${facts.localityCity}`);
      triggerBlobDownload(zipBlob, `listing-kit-${fileSlug}.zip`);
      onComplete();
    } catch {
      setDownloadError(
        'Could not finish building or downloading the zip file. Check browser download permissions and try again.'
      );
    } finally {
      setBuildingZip(false);
    }
  };

  const handleDownloadPhotosSeparate = async () => {
    if (reelPhotos.length === 0) return;
    playClickTick();
    try {
      const zip = new JSZip();
      for (let i = 0; i < reelPhotos.length; i++) {
        const blob = await exportPhotoCanvasBlob(reelPhotos[i]);
        const num = String(i + 1).padStart(2, '0');
        zip.file(`${num}-${slugify(reelPhotos[i].roomName)}.jpg`, blob);
      }
      const out = await zip.generateAsync({ type: 'blob' });
      triggerBlobDownload(out, 'reel-photos-light-fixed.zip');
    } catch {
      setDownloadError('Your browser blocked the photos download. Please allow downloads and try again.');
    }
  };

  const checklistItems = [
    { label: 'Home facts verified', done: completedStations[0] },
    { label: `Reel photos ready (${reelPhotos.length} active)`, done: completedStations[1] && reelPhotos.length >= 3 },
    { label: 'Listing copy, 8 FAQs and fact check', done: Boolean(kit) && completedStations[2] },
    { label: 'Price card PNG (1080 x 1920)', done: completedStations[3] || Boolean(kit) },
    {
      label:
        voiceState.mode === 'none'
          ? 'Voice mode: Captions and music only'
          : voiceState.audioBlob
          ? `Voice audio (${voiceState.duration.toFixed(1)}s)`
          : 'Voice audio (not loaded yet)',
      done: completedStations[4],
    },
    {
      label: exportedReel
        ? `Exported reel video (.${exportedReel.extension})`
        : 'Exported reel video (export in Station 6 to include in zip)',
      done: Boolean(exportedReel),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Finished Items Checklist */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {checklistItems.map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-3 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 px-4 py-3"
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                item.done
                  ? 'border-[var(--accent-brass)] bg-[#D4AF6A] text-[#071A1C]'
                  : 'border-[var(--border-teal)] bg-[var(--bg-panel)] text-transparent'
              }`}
            >
              <Check className="h-3.5 w-3.5 stroke-[3]" />
            </span>
            <span className={`text-xs font-medium ${item.done ? 'text-[var(--text-ivory)]' : 'text-[var(--text-soft)]'}`}>
              {item.label}
            </span>
          </div>
        ))}
      </div>

      {/* Main Full ZIP Button */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!kit || buildingZip}
          onClick={() => void handleDownloadFullZip()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-6 py-3 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] disabled:opacity-45 whitespace-nowrap cursor-pointer"
        >
          {buildingZip ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4" />}
          <span>{buildingZip ? 'Packing listing kit zip...' : 'Download the listing kit'}</span>
        </button>

        {!exportedReel && (
          <span className="text-xs text-[var(--text-soft)]">
            Tip: Export your reel in Station 6 first if you want the video inside the zip too.
          </span>
        )}
      </div>

      {/* Separate Individual Download Buttons */}
      <div className="rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)]/75 p-4">
        <p className="mb-3 text-xs font-medium text-[var(--text-soft)]">Or download individual files</p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={!exportedReel}
            onClick={() => {
              if (!exportedReel) return;
              playClickTick();
              triggerBlobDownload(exportedReel.blob, `listing-walkthrough-reel.${exportedReel.extension}`);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-medium text-[var(--text-ivory)] transition-colors hover:border-[var(--accent-brass)] disabled:opacity-40 cursor-pointer"
          >
            <Film className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
            <span>Reel video</span>
          </button>

          <button
            type="button"
            disabled={!kit}
            onClick={async () => {
              playClickTick();
              try {
                const png = await generatePriceCardBlob();
                triggerBlobDownload(png, 'listing-price-card.png');
              } catch {
                setDownloadError('Could not download the price card PNG.');
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-medium text-[var(--text-ivory)] transition-colors hover:border-[var(--accent-brass)] disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
            <span>Price card PNG</span>
          </button>

          <button
            type="button"
            disabled={!kit}
            onClick={() => {
              playClickTick();
              const blob = new Blob([buildCopyAndFaqText()], { type: 'text/plain;charset=utf-8' });
              triggerBlobDownload(blob, 'listing-copy-faq-and-script.txt');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-medium text-[var(--text-ivory)] transition-colors hover:border-[var(--accent-brass)] disabled:opacity-40 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
            <span>Copy, FAQ and script (.txt)</span>
          </button>

          <button
            type="button"
            disabled={voiceState.mode === 'none' || !voiceState.audioBlob}
            onClick={() => {
              if (!voiceState.audioBlob) return;
              playClickTick();
              triggerBlobDownload(voiceState.audioBlob, voiceState.fileName || 'voice-audio.webm');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-medium text-[var(--text-ivory)] transition-colors hover:border-[var(--accent-brass)] disabled:opacity-40 cursor-pointer"
          >
            <Mic className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
            <span>Voice audio</span>
          </button>

          <button
            type="button"
            disabled={reelPhotos.length === 0}
            onClick={() => void handleDownloadPhotosSeparate()}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-panel)] px-3.5 py-2 text-xs font-medium text-[var(--text-ivory)] transition-colors hover:border-[var(--accent-brass)] disabled:opacity-40 cursor-pointer"
          >
            <ImageIcon className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
            <span>Light fixed reel photos ({reelPhotos.length})</span>
          </button>
        </div>
      </div>

      {downloadNote && (
        <div className="rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 px-4 py-2.5 text-xs text-[var(--signal-good)]">
          {downloadNote}
        </div>
      )}

      {downloadError && (
        <div className="rounded-xl border border-[var(--accent-brass)]/65 bg-[#D4AF6A]/10 px-4 py-2.5 text-xs font-medium text-[var(--text-ivory)]">
          {downloadError}
        </div>
      )}

      {/* Six Checks Before Posting */}
      <div className="rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 p-5">
        <h4 className="font-display mb-3 text-sm font-semibold text-[var(--text-ivory)]">
          Six checks before posting
        </h4>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {PRE_POST_CHECKS.map((label, idx) => (
            <label
              key={label}
              className="flex items-center gap-3 rounded-xl border border-[var(--border-teal)]/60 bg-[var(--bg-panel)]/65 px-3.5 py-2.5 text-xs text-[var(--text-ivory)] cursor-pointer hover:border-[var(--accent-brass)]/50"
            >
              <input
                type="checkbox"
                checked={checkedBoxes[idx]}
                onChange={() => {
                  playClickTick();
                  setCheckedBoxes((prev) => prev.map((v, i) => (i === idx ? !v : v)));
                }}
                className="h-4 w-4 accent-[#D4AF6A] cursor-pointer"
              />
              <span className={checkedBoxes[idx] ? 'text-[var(--accent-brass)]' : 'text-[var(--text-soft)]'}>{label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
