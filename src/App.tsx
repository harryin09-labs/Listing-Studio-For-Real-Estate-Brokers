import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  Check,
  HelpCircle,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEFAULT_FACTS,
  ExportedReel,
  HomeFacts,
  ListingKit,
  LookTheme,
  MusicMood,
  PhotoItem,
  PriceCardData,
  PriceCardSettings,
  ReelPage,
  STATIONS,
  VoiceState,
} from './types';
import { applyVoiceTimingToReel, buildTemplateKit } from './utils/templateKit';
import { playClickTick, playStationChime, setUiSoundMuted } from './utils/sound';
import HeroFloorplan3D from './components/HeroFloorplan3D';
import Station1Facts from './components/Station1Facts';
import Station2Photos from './components/Station2Photos';
import Station3Kit from './components/Station3Kit';
import Station4PriceCard from './components/Station4PriceCard';
import Station5Voice from './components/Station5Voice';
import Station6ReelStudio from './components/Station6ReelStudio';
import Station7Download from './components/Station7Download';

function HouseLogoMark() {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF6A]/65 bg-[#133A3D] text-[#D4AF6A] shadow-sm">
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3 10.5L12 3l9 7.5" />
        <path d="M5.5 9.5V20h13V9.5" />
        <path d="M10 20v-5.5h4V20" />
      </svg>
    </div>
  );
}

const INITIAL_VOICE: VoiceState = {
  mode: 'record',
  audioBlob: null,
  audioUrl: null,
  audioBuffer: null,
  duration: 0,
  fileName: '',
  isAiVoice: false,
};

export default function App() {
  const [soundMuted, setSoundMuted] = useState(false);
  const [howItWorksOpen, setHowItWorksOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const [completed, setCompleted] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
    false,
    false,
  ]);

  const [facts, setFacts] = useState<HomeFacts>(DEFAULT_FACTS);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [kit, setKit] = useState<ListingKit | null>(null);

  const [look, setLook] = useState<LookTheme>('teal');
  const [music, setMusic] = useState<MusicMood>('calm');
  const [priceCardBgPref, setPriceCardBgPref] = useState<'auto' | 'collage' | 'photo' | 'plain'>('auto');
  const [priceCardPhotoIdx, setPriceCardPhotoIdx] = useState(0);
  const [photoStrength, setPhotoStrength] = useState(25);

  const [voiceState, setVoiceState] = useState<VoiceState>(INITIAL_VOICE);
  const [exportedReel, setExportedReel] = useState<ExportedReel | null>(null);
  const [replaySignal, setReplaySignal] = useState(0);

  const reelPhotos = useMemo(() => photos.filter((p) => p.inReel), [photos]);

  // Derived active kit so Stations 4, 5, 6 always have live synced data even before Station 3 runs
  const activeKit = useMemo(
    () => kit ?? buildTemplateKit(facts, reelPhotos),
    [kit, facts, reelPhotos]
  );

  // Compute smart default for Price Card background mode based on reel photos count
  const priceCardSettings: PriceCardSettings = useMemo(() => {
    let resolvedBg: 'collage' | 'photo' | 'plain';
    if (priceCardBgPref === 'auto') {
      resolvedBg = reelPhotos.length >= 3 ? 'collage' : reelPhotos.length >= 1 ? 'photo' : 'plain';
    } else if (priceCardBgPref === 'collage' && reelPhotos.length < 3) {
      resolvedBg = reelPhotos.length >= 1 ? 'photo' : 'plain';
    } else if (priceCardBgPref === 'photo' && reelPhotos.length < 1) {
      resolvedBg = 'plain';
    } else {
      resolvedBg = priceCardBgPref;
    }

    return {
      look,
      bgMode: resolvedBg,
      selectedPhotoIndex: Math.min(priceCardPhotoIdx, Math.max(0, reelPhotos.length - 1)),
      photoStrength,
    };
  }, [look, photoStrength, priceCardBgPref, priceCardPhotoIdx, reelPhotos.length]);

  const doneCount = completed.filter(Boolean).length;

  useEffect(() => {
    setUiSoundMuted(soundMuted);
  }, [soundMuted]);

  const markStationDone = (stationIdx: number) => {
    setCompleted((prev) => {
      const next = [...prev];
      next[stationIdx] = true;
      return next;
    });
    playStationChime();
  };

  const scrollToStation = (elementId: string) => {
    playClickTick();
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleKitChange = (nextKit: ListingKit, shouldReplayReel = false) => {
    // If a voice recording/upload is already loaded, keep proportional page timings
    const syncedKit =
      voiceState.mode !== 'none' && voiceState.duration > 0
        ? { ...nextKit, reel: applyVoiceTimingToReel(nextKit.reel, voiceState.duration) }
        : nextKit;

    setKit(syncedKit);
    setLook(syncedKit.style);
    setMusic(syncedKit.music);
    if (shouldReplayReel) {
      setReplaySignal((n) => n + 1);
    }
  };

  const handleUpdatePriceCardData = (nextCard: PriceCardData) => {
    const base = kit ?? buildTemplateKit(facts, reelPhotos);
    setKit({ ...base, price_card: nextCard });
  };

  const handleUpdatePriceCardSettings = (nextSettings: PriceCardSettings) => {
    setLook(nextSettings.look);
    setPriceCardBgPref(nextSettings.bgMode);
    setPriceCardPhotoIdx(nextSettings.selectedPhotoIndex);
    setPhotoStrength(nextSettings.photoStrength);
  };

  const handleVoiceScriptChange = (nextScript: string) => {
    const base = kit ?? buildTemplateKit(facts, reelPhotos);
    setKit({ ...base, voice_script: nextScript });
  };

  const handleVoiceStateChange = (nextVoice: VoiceState, newDuration?: number) => {
    setVoiceState(nextVoice);
    if (typeof newDuration === 'number' && newDuration > 0.5) {
      const base = kit ?? buildTemplateKit(facts, reelPhotos);
      setKit({
        ...base,
        reel: applyVoiceTimingToReel(base.reel, newDuration),
      });
    }
  };

  const handleUpdateReelPage = (index: number, nextPage: ReelPage) => {
    const base = kit ?? buildTemplateKit(facts, reelPhotos);
    const nextReel = base.reel.map((p, i) => (i === index ? nextPage : p));
    const joinedVoice = nextReel
      .map((p) => p.voice)
      .filter(Boolean)
      .join(' ');
    setKit({
      ...base,
      reel: nextReel,
      voice_script: joinedVoice,
    });
  };

  const handleResetEverything = () => {
    playClickTick();
    if (voiceState.audioUrl) URL.revokeObjectURL(voiceState.audioUrl);
    if (exportedReel?.url) URL.revokeObjectURL(exportedReel.url);

    setFacts(DEFAULT_FACTS);
    setPhotos([]);
    setKit(null);
    setLook('teal');
    setMusic('calm');
    setPriceCardBgPref('auto');
    setPriceCardPhotoIdx(0);
    setPhotoStrength(25);
    setVoiceState(INITIAL_VOICE);
    setExportedReel(null);
    setCompleted([false, false, false, false, false, false, false]);
    setConfirmReset(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isAiVoiceLabelActive = voiceState.mode !== 'none' && voiceState.isAiVoice;

  return (
    <div className="min-h-screen bg-[#071A1C] text-[#F5EFE3]">
      {/* STICKY HEADER */}
      <header className="sticky top-0 z-40 border-b border-[#2A5458]/80 bg-[#071A1C]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          {/* Left: House icon + Listing Studio / Built with Google AI Studio */}
          <button
            type="button"
            onClick={() => {
              playClickTick();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-3 text-left shrink-0 cursor-pointer"
          >
            <HouseLogoMark />
            <div>
              <p className="font-display text-base leading-tight font-bold tracking-tight text-[#F5EFE3]">
                Listing Studio
              </p>
              <p className="font-mono-label text-[11px] leading-tight text-[#BFD3CF]">
                Built with Google AI Studio
              </p>
            </div>
          </button>

          {/* Centre: Progress pill */}
          <div className="rounded-full border border-[#2A5458] bg-[#0F2E2E] px-4 py-1.5 text-xs font-medium text-[#F5EFE3] whitespace-nowrap shrink-0">
            <span className="font-mono-label text-[#D4AF6A] tabular-nums">{doneCount}</span>
            <span className="text-[#BFD3CF]"> of 7 stations done</span>
          </div>

          {/* Right: Speaker toggle */}
          <button
            type="button"
            onClick={() => {
              const nextMuted = !soundMuted;
              setSoundMuted(nextMuted);
              setUiSoundMuted(nextMuted);
              if (!nextMuted) playClickTick();
            }}
            aria-label={soundMuted ? 'Unmute UI sounds' : 'Mute UI sounds'}
            title={soundMuted ? 'Unmute UI sounds' : 'Mute UI sounds'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2A5458] bg-[#0F2E2E] text-[#F5EFE3] transition-colors hover:border-[#D4AF6A] hover:text-[#D4AF6A] cursor-pointer"
          >
            {soundMuted ? <VolumeX className="h-4 w-4 text-[#BFD3CF]" /> : <Volume2 className="h-4 w-4 text-[#D4AF6A]" />}
          </button>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#2A5458]/70">
        <HeroFloorplan3D completedStations={completed} />

        <div className="relative z-10 mx-auto grid max-w-[1380px] grid-cols-1 items-center gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:py-20">
          {/* Left Hero Column */}
          <div className="max-w-2xl space-y-6">
            <p className="font-mono-label text-xs font-semibold tracking-[0.22em] text-[#D4AF6A]">
              PROPERTY WALKTHROUGH REEL AND LISTING KIT
            </p>

            <h1 className="font-display text-4xl leading-[1.06] font-extrabold tracking-tight text-balance sm:text-5xl lg:text-[58px]">
              <span className="block text-[#F5EFE3]">Your home photos in.</span>
              <span className="block text-[#D4AF6A]">A 30 second reel and a full listing kit</span>
              <span className="block text-[#F5EFE3]">out.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#BFD3CF] sm:text-lg">
              Seven stations. Google AI Studio reads your facts, writes the copy and directs the reel. Your browser fixes the light, edits and exports the video.
            </p>

            {/* Three numbered pills */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              {[
                { num: '1', text: 'Light fix only, nothing added' },
                { num: '2', text: 'Every number from your fact sheet' },
                { num: '3', text: 'AI voice is always labelled' },
              ].map((pill) => (
                <div
                  key={pill.num}
                  className="inline-flex items-center gap-2 rounded-full border border-[#2A5458] bg-[#0F2E2E]/90 px-3.5 py-1.5 text-xs font-medium text-[#F5EFE3]"
                >
                  <span className="font-mono-label flex h-5 w-5 items-center justify-center rounded-full bg-[#D4AF6A]/18 text-[11px] font-semibold text-[#D4AF6A] tabular-nums">
                    {pill.num}
                  </span>
                  <span>{pill.text}</span>
                </div>
              ))}
            </div>

            {/* Hero Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => scrollToStation('station-1')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-6 py-3 text-sm font-semibold text-[#071A1C] shadow-lg transition-colors hover:bg-[#E2C17F] whitespace-nowrap cursor-pointer"
              >
                <span>Start with your facts</span>
                <ArrowDown className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playClickTick();
                  setHowItWorksOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#2A5458] bg-[#0F2E2E]/85 px-5 py-3 text-sm font-semibold text-[#F5EFE3] transition-colors hover:border-[#D4AF6A] whitespace-nowrap cursor-pointer"
              >
                <HelpCircle className="h-4 w-4 text-[#D4AF6A]" />
                <span>How it works</span>
              </button>
            </div>
          </div>

          {/* Right Hero Panel: Seven Stations List */}
          <div className="rounded-[20px] border border-[#2A5458] bg-[#0F2E2E]/92 p-5 shadow-2xl">
            <div className="mb-3.5 flex items-center justify-between">
              <p className="font-mono-label text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D4AF6A]">
                Seven stations
              </p>
              <span className="font-mono-label text-xs text-[#BFD3CF] tabular-nums">
                {doneCount}/7
              </span>
            </div>

            <div className="space-y-2">
              {STATIONS.map((station, idx) => {
                const isDone = completed[idx];
                return (
                  <button
                    key={station.elementId}
                    type="button"
                    onClick={() => scrollToStation(station.elementId)}
                    className="flex w-full items-center gap-3 rounded-xl border border-[#2A5458]/70 bg-[#133A3D]/80 px-3.5 py-2.5 text-left transition-colors hover:border-[#D4AF6A] cursor-pointer"
                  >
                    <span
                      className={`font-mono-label flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold tabular-nums transition-colors ${
                        isDone
                          ? 'bg-[#D4AF6A] text-[#071A1C]'
                          : 'border border-[#2A5458] bg-[#071A1C] text-[#BFD3CF]'
                      }`}
                    >
                      {station.number}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#F5EFE3]">
                      {station.shortTitle}
                    </span>
                    {isDone && <Check className="h-4 w-4 shrink-0 text-[#D4AF6A]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* MAIN WORKSPACE BELOW THE HERO */}
      <main className="mx-auto max-w-[1380px] px-5 py-10 sm:px-8 lg:py-14">
        <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_272px]">
          {/* Seven Station Cards Column */}
          <div className="min-w-0 space-y-8">
            {STATIONS.map((station, idx) => {
              const isDone = completed[idx];
              return (
                <section
                  key={station.elementId}
                  id={station.elementId}
                  className={`scroll-mt-24 rounded-[20px] border bg-[#133A3D] p-5 shadow-xl transition-colors sm:p-7 ${
                    isDone ? 'border-[#D4AF6A]' : 'border-[#2A5458]'
                  }`}
                >
                  {/* Station Card Header */}
                  <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-[#2A5458]/70 pb-5">
                    <div className="flex items-start gap-4">
                      <div
                        className={`font-mono-label flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-bold tabular-nums ${
                          isDone
                            ? 'bg-[#D4AF6A] text-[#071A1C]'
                            : 'border border-[#2A5458] bg-[#0F2E2E] text-[#D4AF6A]'
                        }`}
                      >
                        {isDone ? <Check className="h-5 w-5 stroke-[2.8]" /> : station.number}
                      </div>
                      <div>
                        <p className="font-mono-label text-[11px] uppercase tracking-[0.18em] text-[#D4AF6A]">
                          Station {station.number}
                        </p>
                        <h2 className="font-display mt-0.5 text-xl font-bold text-[#F5EFE3] sm:text-2xl">
                          {station.title}
                        </h2>
                        <p className="mt-1 text-sm text-[#BFD3CF]">{station.subtitle}</p>
                      </div>
                    </div>

                    {isDone && (
                      <span className="font-mono-label text-xs font-semibold text-[#D4AF6A]">
                        Done
                      </span>
                    )}
                  </div>

                  {/* Station Body */}
                  {station.number === 1 && (
                    <Station1Facts
                      facts={facts}
                      onChange={setFacts}
                      isDone={completed[0]}
                      onComplete={() => {
                        markStationDone(0);
                        scrollToStation('station-2');
                      }}
                    />
                  )}

                  {station.number === 2 && (
                    <Station2Photos
                      photos={photos}
                      onChangePhotos={setPhotos}
                      isDone={completed[1]}
                      onComplete={() => {
                        markStationDone(1);
                        scrollToStation('station-3');
                      }}
                    />
                  )}

                  {station.number === 3 && (
                    <Station3Kit
                      facts={facts}
                      reelPhotos={reelPhotos}
                      kit={kit}
                      isAiVoiceLabelActive={isAiVoiceLabelActive}
                      onKitChange={handleKitChange}
                      onComplete={() => markStationDone(2)}
                    />
                  )}

                  {station.number === 4 && (
                    <Station4PriceCard
                      data={activeKit.price_card}
                      settings={priceCardSettings}
                      reelPhotos={reelPhotos}
                      isDone={completed[3]}
                      onChangeData={handleUpdatePriceCardData}
                      onChangeSettings={handleUpdatePriceCardSettings}
                      onComplete={() => markStationDone(3)}
                    />
                  )}

                  {station.number === 5 && (
                    <Station5Voice
                      voiceScript={activeKit.voice_script}
                      onChangeScript={handleVoiceScriptChange}
                      voiceState={voiceState}
                      onChangeVoice={handleVoiceStateChange}
                      isDone={completed[4]}
                      onComplete={() => {
                        markStationDone(4);
                        scrollToStation('station-6');
                      }}
                    />
                  )}

                  {station.number === 6 && (
                    <Station6ReelStudio
                      kit={activeKit}
                      locality={facts.localityCity}
                      reelPhotos={reelPhotos}
                      look={look}
                      music={music}
                      priceCardSettings={priceCardSettings}
                      voiceState={voiceState}
                      exportedReel={exportedReel}
                      replaySignal={replaySignal}
                      onChangeLook={setLook}
                      onChangeMusic={setMusic}
                      onUpdatePage={handleUpdateReelPage}
                      onExportComplete={(exported) => {
                        setExportedReel(exported);
                        markStationDone(5);
                      }}
                    />
                  )}

                  {station.number === 7 && (
                    <Station7Download
                      facts={facts}
                      reelPhotos={reelPhotos}
                      kit={activeKit}
                      look={look}
                      priceCardSettings={priceCardSettings}
                      voiceState={voiceState}
                      exportedReel={exportedReel}
                      completedStations={completed}
                      onComplete={() => markStationDone(6)}
                    />
                  )}
                </section>
              );
            })}
          </div>

          {/* STICKY RIGHT SIDEBAR ON WIDE SCREENS */}
          <aside className="sticky top-24 hidden rounded-[20px] border border-[#2A5458] bg-[#0F2E2E] p-5 shadow-xl xl:block">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-mono-label text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D4AF6A]">
                Studio progress
              </p>
              <span className="font-mono-label text-xs text-[#BFD3CF] tabular-nums">
                {doneCount} / 7
              </span>
            </div>

            <nav aria-label="Stations" className="space-y-1.5">
              {STATIONS.map((station, idx) => {
                const isDone = completed[idx];
                return (
                  <button
                    key={station.elementId}
                    type="button"
                    onClick={() => scrollToStation(station.elementId)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#133A3D] cursor-pointer"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold tabular-nums ${
                        isDone
                          ? 'border-[#D4AF6A] bg-[#D4AF6A] text-[#071A1C]'
                          : 'border-[#2A5458] bg-[#071A1C] text-[#BFD3CF]'
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : station.number}
                    </span>
                    <span
                      className={`truncate text-xs font-medium ${
                        isDone ? 'text-[#F5EFE3]' : 'text-[#BFD3CF]'
                      }`}
                    >
                      {station.shortTitle}
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-5 border-t border-[#2A5458]/70 pt-4">
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => {
                    playClickTick();
                    setConfirmReset(true);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#2A5458] bg-[#071A1C] px-4 py-2.5 text-xs font-semibold text-[#BFD3CF] transition-colors hover:border-[#D4AF6A] hover:text-[#F5EFE3] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset everything</span>
                </button>
              ) : (
                <div className="space-y-2 rounded-xl border border-[#D4AF6A]/60 bg-[#071A1C] p-3">
                  <p className="text-xs text-[#F5EFE3]">Clear all photos, kit, voice and reel?</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleResetEverything}
                      className="rounded-lg bg-[#D4AF6A] py-1.5 text-xs font-semibold text-[#071A1C] hover:bg-[#E2C17F] cursor-pointer"
                    >
                      Yes, reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-lg border border-[#2A5458] py-1.5 text-xs font-medium text-[#BFD3CF] hover:text-[#F5EFE3] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* HOW IT WORKS DIALOG */}
      {howItWorksOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-it-works-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#041012]/80 p-4"
          onClick={() => setHowItWorksOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-[20px] border border-[#2A5458] bg-[#0F2E2E] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono-label text-[11px] uppercase tracking-[0.18em] text-[#D4AF6A]">
                  How it works
                </p>
                <h3 id="how-it-works-title" className="font-display text-xl font-bold text-[#F5EFE3]">
                  Seven stations from photos to listing kit
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHowItWorksOpen(false)}
                aria-label="Close dialog"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2A5458] bg-[#071A1C] text-[#BFD3CF] hover:border-[#D4AF6A] hover:text-[#F5EFE3] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-[#BFD3CF]">
              {STATIONS.map((s) => (
                <div key={s.number} className="flex items-start gap-3">
                  <span className="font-mono-label mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#133A3D] text-xs font-semibold text-[#D4AF6A] tabular-nums">
                    {s.number}
                  </span>
                  <div>
                    <p className="font-semibold text-[#F5EFE3]">{s.shortTitle}</p>
                    <p className="text-xs text-[#BFD3CF]">{s.subtitle}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setHowItWorksOpen(false);
                  scrollToStation('station-1');
                }}
                className="rounded-xl bg-[#D4AF6A] px-5 py-2.5 text-sm font-semibold text-[#071A1C] hover:bg-[#E2C17F] cursor-pointer"
              >
                Start at Station 1
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
