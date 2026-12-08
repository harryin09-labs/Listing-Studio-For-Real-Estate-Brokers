import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Download, Film, House, Image, ListChecks, Mic, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  DEFAULT_FACTS, ExportedReel, HomeFacts, ListingKit, LookTheme, MusicMood, PhotoItem, PriceCardData,
  PriceCardSettings, ReelPage, STATIONS, VoiceState,
} from './types';
import { applyVoiceTimingToReel, buildTemplateKit } from './utils/templateKit';
import { playClickTick, playStationChime, setUiSoundMuted } from './utils/sound';
import { clearDraft, loadDraft, saveDraft } from './utils/draft';
import { loadDemoProject } from './utils/demo';
import Station1Facts from './components/Station1Facts';
import Station2Photos from './components/Station2Photos';
import Station3Kit from './components/Station3Kit';
import Station4PriceCard from './components/Station4PriceCard';
import Station5Voice from './components/Station5Voice';
import Station6ReelStudio from './components/Station6ReelStudio';
import Station7Download from './components/Station7Download';

const HeroFloorplan3D = lazy(() => import('./components/HeroFloorplan3D'));
const stationIcons = [House, Image, ListChecks, Sparkles, Mic, Film, Download];
const emptyProgress = () => Array<boolean>(STATIONS.length).fill(false);
const INITIAL_VOICE: VoiceState = {
  mode: 'record', audioBlob: null, audioUrl: null, audioBuffer: null, duration: 0, fileName: '', isAiVoice: false,
};
type Theme = 'dark' | 'light' | 'system';
function storedTheme(): Theme {
  try {
    const value = localStorage.getItem('listing-studio-theme');
    if (value === 'system' || value === 'light') return value;
  } catch { /* Browser storage can be disabled. */ }
  return 'dark';
}

export default function App() {
  const [soundMuted, setSoundMuted] = useState(true);
  const [theme, setTheme] = useState<Theme>(storedTheme);
  const [active, setActive] = useState(0);
  const [intro, setIntro] = useState(true);
  const [showHeroVisual, setShowHeroVisual] = useState(false);
  const [demo, setDemo] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [completed, setCompleted] = useState(emptyProgress);
  const stationHeading = useRef<HTMLHeadingElement>(null);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const focusStation = useRef(false);
  const projectEpoch = useRef(0);
  const inputsRevision = useRef(0);
  const renderRevision = useRef(0);
  const currentEpoch = projectEpoch.current;
  const currentInputs = inputsRevision.current;
  const currentRender = renderRevision.current;
  const [projectKey, setProjectKey] = useState(0);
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
  const activeStation = STATIONS[active];

  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: light)');
    const apply = () => {
      const resolved = theme === 'system' ? (system.matches ? 'light' : 'dark') : theme;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.colorScheme = resolved;
    };
    apply();
    system.addEventListener('change', apply);
    try { localStorage.setItem('listing-studio-theme', theme); } catch { /* Theme still works in memory. */ }
    return () => system.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 681px) and (prefers-reduced-motion: no-preference)');
    const update = () => setShowHeroVisual(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => { setUiSoundMuted(soundMuted); }, [soundMuted]);
  useEffect(() => {
    if (!focusStation.current) return;
    focusStation.current = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    stationHeading.current?.focus({ preventScroll: true });
  }, [active, intro, projectKey]);

  const markStationDone = (index: number) => {
    setCompleted((prev) => prev.map((done, i) => i === index || done));
    playStationChime();
  };

  const goTo = (index: number) => {
    if (!intro && index === active) return;
    playClickTick();
    focusStation.current = true;
    setIntro(false);
    setActive(index);
  };

  const invalidateExport = () => {
    renderRevision.current += 1;
    setExportedReel(null);
    setCompleted((prev) => prev.map((done, index) => index < 5 && done));
  };

  const invalidateKit = (station: number) => {
    inputsRevision.current += 1;
    invalidateExport();
    if (kit || exportedReel) setStatus('Project inputs changed. Review the refreshed template and export a new reel.');
    setKit(null);
    setVoiceState(INITIAL_VOICE);
    setCompleted((prev) => prev.map((done, index) => index < 2 && index !== station && done));
  };

  const updateFacts = (next: HomeFacts) => {
    invalidateKit(0);
    setFacts(next);
  };

  const updatePhotos = (next: PhotoItem[]) => {
    if (currentEpoch !== projectEpoch.current || currentInputs !== inputsRevision.current) return;
    const sourceKey = (items: PhotoItem[]) => JSON.stringify(items.filter((p) => p.inReel).map(
      ({ id, roomName, detail }) => [id, roomName, detail],
    ));
    if (sourceKey(photos) !== sourceKey(next)) {
      invalidateKit(1);
    } else {
      invalidateExport();
    }
    setPhotos(next);
  };

  const updateKit = (nextKit: ListingKit, replay = false) => {
    if (currentEpoch !== projectEpoch.current || currentInputs !== inputsRevision.current) return;
    invalidateExport();
    setKit(voiceState.mode !== 'none' && voiceState.duration > 0
      ? { ...nextKit, reel: applyVoiceTimingToReel(nextKit.reel, voiceState.duration) }
      : nextKit);
    setLook(nextKit.style);
    setMusic(nextKit.music);
    setCompleted((prev) => prev.map((done, index) => index < 3 && done));
    if (replay) setReplaySignal((n) => n + 1);
  };

  useEffect(() => {
    const url = exportedReel?.url;
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [exportedReel?.url]);

  useEffect(() => {
    const url = voiceState.audioUrl;
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [voiceState.audioUrl]);

  const replaceProject = (index: number) => {
    projectEpoch.current += 1;
    inputsRevision.current += 1;
    invalidateExport();
    setProjectKey(projectEpoch.current);
    focusStation.current = true;
    setIntro(false);
    setActive(index);
  };

  const runProjectAction = async (action: 'save' | 'resume' | 'demo' | 'reset') => {
    if (busy) return;
    if ((action === 'resume' || action === 'demo') &&
      (!intro || photos.length || kit) &&
      !window.confirm('Replace the open workspace? Save a draft first if you need to keep it.')) return;
    setBusy(true);
    setStatus(action === 'save' ? 'Saving draft…' : action === 'reset' ? 'Clearing workspace…' : 'Loading project…');
    try {
      if (action === 'save') {
        await saveDraft({ facts, kit, look, music, bg: priceCardBgPref, photoIndex: priceCardPhotoIdx,
          strength: photoStrength, completed, active, demo }, photos, voiceState);
        setStatus('Draft saved on this browser. Exported video can be regenerated.');
      } else if (action === 'resume') {
        const draft = await loadDraft();
        if (!draft) {
          setStatus('No saved draft in this browser. Use Save draft after making changes.');
          return;
        }
        replaceProject(draft.active);
        setFacts(draft.facts);
        setPhotos(draft.photos);
        setKit(draft.kit);
        setLook(draft.look);
        setMusic(draft.music);
        setPriceCardBgPref(draft.bg);
        setPriceCardPhotoIdx(draft.photoIndex);
        setPhotoStrength(draft.strength);
        setCompleted(draft.completed);
        setDemo(draft.demo);
        setVoiceState(draft.voice);
        setStatus('Draft restored. Generate a fresh reel before downloading the video.');
      } else {
        const sample = action === 'demo' ? await loadDemoProject() : null;
        if (action === 'reset') await clearDraft();
        replaceProject(sample ? 2 : 0);
        setFacts(sample?.facts ?? DEFAULT_FACTS);
        setPhotos(sample?.photos ?? []);
        setKit(sample?.kit ?? null);
        setLook('teal');
        setMusic('calm');
        setPriceCardBgPref('auto');
        setPriceCardPhotoIdx(0);
        setPhotoStrength(25);
        setVoiceState(INITIAL_VOICE);
        setCompleted(sample ? [true, true, true, false, false, false, false] : emptyProgress());
        setDemo(Boolean(sample));
        setConfirmReset(false);
        setStatus(sample ? 'Fictional demo loaded. The sample kit uses the local template.' : 'Workspace and saved draft cleared.');
      }
    } catch {
      setStatus(action === 'demo' ? 'Demo photos could not load. Try again.' : 'Draft operation failed. Check browser storage and try again.');
    } finally {
      setBusy(false);
    }
  };

  const isAiVoiceLabelActive = voiceState.mode !== 'none' && voiceState.isAiVoice;

  const handleUpdatePriceCardData = (nextCard: PriceCardData) => {
    invalidateExport();
    const base = kit ?? buildTemplateKit(facts, reelPhotos);
    setKit({ ...base, price_card: nextCard });
  };

  const handleUpdatePriceCardSettings = (nextSettings: PriceCardSettings) => {
    invalidateExport();
    setLook(nextSettings.look);
    setPriceCardBgPref(nextSettings.bgMode);
    setPriceCardPhotoIdx(nextSettings.selectedPhotoIndex);
    setPhotoStrength(nextSettings.photoStrength);
  };

  const handleVoiceScriptChange = (nextScript: string) => {
    invalidateExport();
    const base = kit ?? buildTemplateKit(facts, reelPhotos);
    setKit({ ...base, voice_script: nextScript });
  };

  const handleVoiceStateChange = (nextVoice: VoiceState, newDuration?: number) => {
    if (currentEpoch !== projectEpoch.current || currentInputs !== inputsRevision.current) {
      if (nextVoice.audioUrl) URL.revokeObjectURL(nextVoice.audioUrl);
      return;
    }
    invalidateExport();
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
    invalidateExport();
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

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-ivory)]">
      <header className="studio-header">
        <div className="studio-wrap studio-header-row">
          <button type="button" className="studio-brand" onClick={() => {
            setIntro(true);
            window.scrollTo({ top: 0, behavior: 'instant' });
          }}>
            <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="42" height="42" />
            <span><strong>Listing Studio</strong><small>Harpreet Singh Lab</small></span>
          </button>
          <div className="studio-tools">
            <label className="studio-theme">
              <span className="sr-only">Appearance</span>
              <select value={theme} onChange={(e) => setTheme(e.target.value as Theme)}>
                <option value="dark">Dark</option><option value="light">Light</option><option value="system">System</option>
              </select>
            </label>
            <button type="button" className="studio-control studio-icon" onClick={() => setSoundMuted(!soundMuted)}
              aria-label={soundMuted ? 'Unmute interface sounds' : 'Mute interface sounds'}>
              {soundMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
          </div>
        </div>
        <nav aria-label="Workflow stations" className="studio-wrap studio-nav">
          {STATIONS.map((station, index) => {
            const Icon = completed[index] ? Check : stationIcons[index];
            return <button key={station.number} type="button" aria-current={index === active ? 'step' : undefined}
              aria-label={`${station.shortTitle}${completed[index] ? ', complete' : ''}`} onClick={() => goTo(index)}>
              <Icon size={16} aria-hidden="true" /><span>{station.shortTitle}</span>
            </button>;
          })}
        </nav>
      </header>

      {intro && <section className="studio-hero">
        {showHeroVisual && <Suspense fallback={null}><HeroFloorplan3D completedStations={completed} /></Suspense>}
        <div className="studio-wrap studio-hero-inner">
          <div className="studio-hero-copy">
            <h1>Give every listing <em>a proper launch.</em></h1>
            <p>Turn property photos and facts into an AI-assisted listing kit, a branded price card and a vertical walkthrough reel.</p>
            <div className="studio-tools mt-6">
              <button type="button" className="studio-primary" onClick={() => goTo(0)}>Start listing <ArrowRight size={17} /></button>
              <button type="button" className="studio-control" disabled={busy} onClick={() => void runProjectAction('demo')}>Load demo</button>
              <button type="button" className="studio-control" onClick={() => helpDialog.current?.showModal()}>How it works</button>
            </div>
          </div>
          <div className="studio-hero-photo">
            <img src={`${import.meta.env.BASE_URL}demo/living-room.jpg`} alt="Fictional demo apartment with warm oak and arched windows" width="768" height="512" fetchPriority="high" />
            <span>Fictional demo property</span>
          </div>
        </div>
      </section>}

      <dialog ref={helpDialog} aria-labelledby="studio-guide-title" className="studio-guide">
        <h2 id="studio-guide-title">From property facts to a listing kit</h2>
        <ol>
          {STATIONS.map((station) => <li key={station.number}><strong>{station.shortTitle}</strong> {station.subtitle}</li>)}
        </ol>
        <form method="dialog"><button type="submit" className="studio-control">Close guide</button></form>
      </dialog>

      <main id="workspace" className="studio-wrap studio-main">
        <div className="studio-workbar">
          <div className="studio-progress">
            <span>{demo ? 'Demo project' : 'Listing workspace'}</span>
            <progress aria-label="Station progress" value={doneCount} max={7} />
            <span>{doneCount}/7 complete</span>
          </div>
          <div className="studio-tools">
            <button type="button" className="studio-control" disabled={busy} onClick={() => void runProjectAction('save')}>Save draft</button>
            <button type="button" className="studio-control" disabled={busy} onClick={() => void runProjectAction('resume')}>Resume</button>
            <button type="button" className="studio-control studio-icon" aria-label="Reset workspace" title="Reset workspace"
              onClick={() => setConfirmReset(!confirmReset)} disabled={busy}><RotateCcw size={16} /></button>
          </div>
        </div>
        {confirmReset && <div className="studio-notice">
          <p>Clear the open project and the saved draft on this browser?</p>
          <button type="button" className="studio-control" disabled={busy} onClick={() => void runProjectAction('reset')}>Clear workspace</button>
          <button type="button" className="studio-control" onClick={() => setConfirmReset(false)}>Cancel</button>
        </div>}
        <p role="status" className={status ? 'studio-notice' : 'sr-only'}>{status}</p>

        <fieldset key={projectKey} disabled={busy} className="min-w-0">
          {STATIONS.map((station, idx) => (
            <section key={station.elementId} id={station.elementId} hidden={idx !== active} className="studio-station"
              aria-labelledby={`${station.elementId}-title`}>
              <div className="studio-station-heading">
                <div>
                  <p className="studio-kicker">Station {station.number} of {STATIONS.length}</p>
                  <h2 id={`${station.elementId}-title`} tabIndex={-1} ref={idx === active ? stationHeading : undefined}>{station.title}</h2>
                  <p>{station.subtitle}</p>
                </div>
                {completed[idx] && <span className="studio-complete"><Check size={16} /> Complete</span>}
              </div>
              {station.number === 1 && (
                <Station1Facts
                  facts={facts}
                  onChange={updateFacts}
                  isDone={completed[0]}
                  onComplete={() => {
                    markStationDone(0);
                    goTo(1);
                  }}
                />
              )}

              {station.number === 2 && (
                <Station2Photos
                  photos={photos}
                  onChangePhotos={updatePhotos}
                  isDone={completed[1]}
                  onComplete={() => {
                    markStationDone(1);
                    goTo(2);
                  }}
                />
              )}

              {station.number === 3 && (
                <Station3Kit
                  facts={facts}
                  reelPhotos={reelPhotos}
                  kit={kit}
                  isAiVoiceLabelActive={isAiVoiceLabelActive}
                  onKitChange={updateKit}
                  onComplete={() => { if (currentInputs === inputsRevision.current) markStationDone(2); }}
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
                    goTo(5);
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
                  active={idx === active}
                  onChangeLook={(value) => { invalidateExport(); setLook(value); }}
                  onChangeMusic={(value) => { invalidateExport(); setMusic(value); }}
                  onUpdatePage={handleUpdateReelPage}
                  onExportComplete={(exported) => {
                    if (currentRender !== renderRevision.current) {
                      URL.revokeObjectURL(exported.url);
                      return;
                    }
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
                  onComplete={() => { if (currentRender === renderRevision.current) markStationDone(6); }}
                />
              )}
            </section>
          ))}
        </fieldset>

        <div className="studio-pagination">
          <button type="button" className="studio-control" disabled={active === 0} onClick={() => goTo(active - 1)}><ArrowLeft size={16} /> Previous</button>
          <span className="hidden sm:inline">{activeStation.shortTitle}</span>
          <button type="button" className="studio-control" disabled={active === STATIONS.length - 1} onClick={() => goTo(active + 1)}>Next <ArrowRight size={16} /></button>
        </div>
      </main>
    </div>
  );
}
