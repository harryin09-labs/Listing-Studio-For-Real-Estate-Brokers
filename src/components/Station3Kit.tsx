import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  Loader2,
  Send,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { HomeFacts, ListingKit, PhotoItem } from '../types';
import { buildTemplateKit, normalizeKit, sanitizeKitObject } from '../utils/templateKit';
import { playClickTick } from '../utils/sound';

type KitTab = 'fact_check' | 'reel' | 'copy' | 'faq' | 'json';

const QUICK_CHIPS = [
  'Hold the living room longer',
  'Use a slow pull out on page 2',
  'Swap pages 3 and 4',
  'Punchier on screen text',
  'Dusk look with luxe music',
];

interface Station3KitProps {
  facts: HomeFacts;
  reelPhotos: PhotoItem[];
  kit: ListingKit | null;
  isAiVoiceLabelActive: boolean;
  onKitChange: (kit: ListingKit, shouldReplayReel?: boolean) => void;
  onComplete: () => void;
}

export default function Station3Kit({
  facts,
  reelPhotos,
  kit,
  isAiVoiceLabelActive,
  onKitChange,
  onComplete,
}: Station3KitProps) {
  const [activeTab, setActiveTab] = useState<KitTab>('fact_check');
  const [loadingWrite, setLoadingWrite] = useState(false);
  const [streamPreview, setStreamPreview] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [changeRequest, setChangeRequest] = useState('');
  const [loadingChange, setLoadingChange] = useState(false);

  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (kit) {
      setJsonDraft(JSON.stringify(kit, null, 2));
      setJsonError('');
    }
  }, [kit]);

  const instagramTextWithDisclosure = (raw: string) => {
    const trimmed = raw.trim();
    if (!isAiVoiceLabelActive) return trimmed;
    if (trimmed.endsWith('Voice created with AI.')) return trimmed;
    return `${trimmed}\n\nVoice created with AI.`;
  };

  const handleCopy = async (key: string, text: string) => {
    playClickTick();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setErrorMsg('Clipboard access was blocked by the browser. Select the text and copy manually.');
    }
  };

  const handleWriteWithAi = async () => {
    playClickTick();
    setLoadingWrite(true);
    setErrorMsg('');
    setStreamPreview('');
    setStatusNote('Google AI Studio is reading your facts and directing the 30 second reel...');

    try {
      const photoPayload = reelPhotos.map((p) => ({
        roomName: p.roomName,
        detail: p.detail,
      }));

      const response = await fetch('/api/generate-kit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facts, photos: photoPayload }),
      });

      if (!response.ok || !response.body) {
        throw new Error('Could not connect to Google AI Studio.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let receivedKit: ListingKit | null = null;
      let streamError = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const lines = rawEvent.split('\n');
          let eventType = 'message';
          let dataStr = '';
          for (const line of lines) {
            if (line.startsWith('event:')) eventType = line.slice(6).trim();
            else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
          }
          if (!dataStr) continue;
          try {
            const payload = JSON.parse(dataStr) as Record<string, unknown>;
            if (eventType === 'chunk' && typeof payload.text === 'string') {
              setStreamPreview((prev) => prev + payload.text);
            } else if (eventType === 'retry' && typeof payload.message === 'string') {
              setStatusNote(payload.message);
            } else if (eventType === 'done' && payload.kit) {
              receivedKit = normalizeKit(payload.kit, facts, reelPhotos);
            } else if (eventType === 'error' && typeof payload.error === 'string') {
              streamError = payload.error;
            }
          } catch {
            // Ignore malformed partial SSE frames
          }
        }
      }

      if (streamError) {
        throw new Error(streamError);
      }

      if (!receivedKit) {
        throw new Error('Kit response was incomplete. Please try again.');
      }

      onKitChange(receivedKit, false);
      setActiveTab('fact_check'); // Open Fact check tab first after every answer
      onComplete();
      setStatusNote('Kit written and fact checked. Review the Fact check tab below.');
      setStreamPreview('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not write the kit right now. Your work is safe, try again or build a template without AI.'
      );
      setStatusNote('');
    } finally {
      setLoadingWrite(false);
    }
  };

  const handleBuildTemplate = () => {
    playClickTick();
    setErrorMsg('');
    const template = buildTemplateKit(facts, reelPhotos);
    onKitChange(template, false);
    setActiveTab('fact_check');
    onComplete();
    setStatusNote('Built a clean template directly from your facts and room names.');
  };

  const handleApplyChange = async (customPrompt?: string) => {
    const reqText = (customPrompt ?? changeRequest).trim();
    if (!kit || !reqText) return;

    playClickTick();
    setLoadingChange(true);
    setErrorMsg('');
    setStatusNote(`Asking Google AI Studio: "${reqText}"...`);

    try {
      const response = await fetch('/api/refine-kit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentKit: kit,
          facts,
          photos: reelPhotos.map((p) => ({ roomName: p.roomName, detail: p.detail })),
          requestText: reqText,
        }),
      });

      const data = (await response.json()) as { kit?: unknown; error?: string };
      if (!response.ok || !data.kit) {
        throw new Error(data.error || 'Could not apply change.');
      }

      const updated = normalizeKit(data.kit, facts, reelPhotos);
      onKitChange(updated, true); // Replay reel automatically
      setActiveTab('fact_check');
      setChangeRequest('');
      setStatusNote('Updated your full kit and replayed the reel preview below.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not apply that change right now. Your existing kit is unchanged.'
      );
      setStatusNote('');
    } finally {
      setLoadingChange(false);
    }
  };

  const handleJsonEdit = (raw: string) => {
    setJsonDraft(raw);
    try {
      const parsed = JSON.parse(raw);
      const normalized = sanitizeKitObject(normalizeKit(parsed, facts, reelPhotos));
      setJsonError('');
      onKitChange(normalized, false);
    } catch (e) {
      setJsonError(e instanceof Error ? `Invalid JSON: ${e.message}` : 'Invalid JSON');
    }
  };

  const tabs: Array<{ id: KitTab; label: string }> = [
    { id: 'fact_check', label: 'Fact check' },
    { id: 'reel', label: 'Reel plan' },
    { id: 'copy', label: 'Listing copy' },
    { id: 'faq', label: 'FAQ' },
    { id: 'json', label: 'Kit JSON' },
  ];

  return (
    <div className="space-y-6">
      {/* Primary Actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={loadingWrite}
          onClick={() => void handleWriteWithAi()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-2.5 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] disabled:opacity-60 whitespace-nowrap cursor-pointer"
        >
          {loadingWrite ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{loadingWrite ? 'Google AI Studio is writing...' : 'Write my kit with Google AI Studio'}</span>
        </button>

        <button
          type="button"
          disabled={loadingWrite}
          onClick={handleBuildTemplate}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] px-4 py-2.5 text-sm font-medium text-[var(--text-ivory)] transition-colors hover:border-[var(--accent-brass)] disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          <Wrench className="h-4 w-4 text-[var(--accent-brass)]" />
          <span>Build a template without AI</span>
        </button>
      </div>

      {/* Live Streaming Preview */}
      {loadingWrite && (
        <div className="rounded-2xl border border-[var(--accent-brass)]/45 bg-[var(--bg-base)] p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-[var(--accent-brass)]">
            <span className="font-mono-label uppercase tracking-wider">Live response</span>
            <span>{statusNote}</span>
          </div>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono-label text-xs leading-relaxed text-[var(--text-soft)]">
            {streamPreview || 'Waiting for first tokens...'}
          </pre>
        </div>
      )}

      {!loadingWrite && statusNote && (
        <div className="rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)]/75 px-4 py-2.5 text-xs text-[var(--text-soft)]">
          {statusNote}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-[var(--accent-brass)]/65 bg-[#D4AF6A]/10 px-4 py-2.5 text-xs font-medium text-[var(--text-ivory)]">
          {errorMsg}
        </div>
      )}

      {/* Kit Viewer Tabs */}
      {kit && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] p-1.5">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playClickTick();
                    setActiveTab(tab.id);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#D4AF6A] text-[#071A1C]'
                      : 'text-[var(--text-soft)] hover:bg-[var(--bg-panel)] hover:text-[var(--text-ivory)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab 1 (Default): Fact check + Removed */}
          {activeTab === 'fact_check' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)]/70 p-4">
                <h4 className="font-display mb-3 text-sm font-semibold text-[var(--text-ivory)]">
                  Verified claims ({kit.fact_check.length})
                </h4>
                <div className="divide-y divide-[var(--border-teal)]/50">
                  {kit.fact_check.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-2 sm:gap-4">
                      <p className="text-sm text-[var(--text-ivory)]">{item.claim}</p>
                      <p className="font-mono-label text-xs text-[var(--accent-brass)] sm:text-right">
                        Source: {item.source}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)]/70 p-4">
                <h4 className="font-display mb-2 text-sm font-semibold text-[var(--text-ivory)]">
                  Removed or left out ({kit.removed.length})
                </h4>
                <p className="mb-3 text-xs text-[var(--text-soft)]">
                  Details deliberately omitted because they were not in your fact sheet.
                </p>
                {kit.removed.length === 0 ? (
                  <p className="text-xs text-[var(--text-soft)]">Nothing had to be removed.</p>
                ) : (
                  <ul className="space-y-1.5 text-sm text-[var(--text-soft)]">
                    {kit.removed.map((entry, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF6A]" />
                        <span>{entry}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Reel plan */}
          {activeTab === 'reel' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-soft)]">
                <span>
                  Title: <strong className="text-[var(--text-ivory)]">{kit.title}</strong>
                </span>
                <span className="font-mono-label tabular-nums text-[var(--accent-brass)]">
                  Look: {kit.style} · Music: {kit.music} · Total:{' '}
                  {kit.reel.reduce((s, p) => s + p.seconds, 0).toFixed(1)}s
                </span>
              </div>
              <div className="space-y-2.5">
                {kit.reel.map((page) => (
                  <div
                    key={page.page}
                    className="rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 p-3.5"
                  >
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-label text-xs font-semibold text-[var(--accent-brass)] tabular-nums">
                          Page {page.page}
                        </span>
                        <span className="text-xs text-[var(--text-soft)]">
                          · {page.photo === 0 ? 'Price card end card' : `Photo ${page.photo}`}
                        </span>
                        <span className="text-xs text-[var(--text-soft)]">· {page.label}</span>
                      </div>
                      <span className="font-mono-label text-xs text-[var(--text-soft)] tabular-nums">
                        {page.seconds}s · {page.motion}
                      </span>
                    </div>
                    <p className="font-display text-sm font-semibold text-[var(--text-ivory)]">
                      On screen: {page.on_screen}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-soft)]">
                      Voice: {page.voice}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 3: Listing copy */}
          {activeTab === 'copy' && (
            <div className="space-y-4">
              {[
                {
                  key: 'portal',
                  title: 'Portal listing (99acres, Magicbricks, Housing)',
                  text: kit.listing.portal,
                },
                {
                  key: 'instagram',
                  title: 'Instagram reel caption',
                  text: instagramTextWithDisclosure(kit.listing.instagram),
                },
                {
                  key: 'whatsapp',
                  title: 'WhatsApp broadcast message',
                  text: kit.listing.whatsapp,
                },
              ].map((block) => (
                <div
                  key={block.key}
                  className="rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 p-4"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h4 className="font-display text-sm font-semibold text-[var(--text-ivory)]">{block.title}</h4>
                    <button
                      type="button"
                      onClick={() => void handleCopy(block.key, block.text)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-teal)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs font-medium text-[var(--text-ivory)] transition-colors hover:border-[var(--accent-brass)] whitespace-nowrap cursor-pointer"
                    >
                      {copiedKey === block.key ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-[var(--accent-brass)]" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text-soft)]">{block.text}</p>
                </div>
              ))}
            </div>
          )}

          {/* Tab 4: FAQ */}
          {activeTab === 'faq' && (
            <div className="space-y-3">
              {kit.faq.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 p-4"
                >
                  <p className="font-display text-sm font-semibold text-[var(--text-ivory)]">
                    {idx + 1}. {item.q}
                  </p>
                  <p className="mt-1.5 text-sm text-[var(--text-soft)]">{item.a}</p>
                </div>
              ))}
            </div>
          )}

          {/* Tab 5: Editable Kit JSON */}
          {activeTab === 'json' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-soft)]">
                <span className="inline-flex items-center gap-1.5">
                  <FileCode2 className="h-4 w-4 text-[var(--accent-brass)]" />
                  Edits update the price card, voice script, reel studio and downloads live.
                </span>
                {jsonError ? (
                  <span className="text-[var(--signal-error)]">{jsonError}</span>
                ) : (
                  <span className="text-[var(--signal-good)]">Valid JSON synced</span>
                )}
              </div>
              <textarea
                rows={16}
                value={jsonDraft}
                onChange={(e) => handleJsonEdit(e.target.value)}
                spellCheck={false}
                className="font-mono-label w-full rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] p-3.5 text-xs leading-relaxed text-[var(--text-ivory)] focus:border-[var(--accent-brass)] focus:outline-none"
              />
            </div>
          )}

          {/* Ask Google AI Studio to change anything */}
          <div className="rounded-2xl border border-[var(--border-teal)] bg-[var(--bg-base)]/80 p-4 space-y-3">
            <label htmlFor="ai-change-input" className="block font-display text-sm font-semibold text-[var(--text-ivory)]">
              Ask Google AI Studio to change anything
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                id="ai-change-input"
                type="text"
                value={changeRequest}
                onChange={(e) => setChangeRequest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !loadingChange && changeRequest.trim()) {
                    void handleApplyChange();
                  }
                }}
                placeholder="For example: Make the opening warmer or hold the balcony longer"
                className="min-w-0 flex-1 rounded-xl border border-[var(--border-teal)] bg-[var(--bg-panel)] px-3.5 py-2.5 text-sm text-[var(--text-ivory)] placeholder-[var(--text-soft)]/50 focus:border-[var(--accent-brass)] focus:outline-none"
              />
              <button
                type="button"
                disabled={loadingChange || !changeRequest.trim()}
                onClick={() => void handleApplyChange()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-2.5 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] disabled:opacity-45 whitespace-nowrap cursor-pointer"
              >
                {loadingChange ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                <span>{loadingChange ? 'Updating...' : 'Change it'}</span>
              </button>
            </div>

            {/* Five quick chips */}
            <div className="flex flex-wrap gap-2">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={loadingChange}
                  onClick={() => {
                    setChangeRequest(chip);
                    void handleApplyChange(chip);
                  }}
                  className="rounded-lg border border-[var(--border-teal)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs text-[var(--text-soft)] transition-colors hover:border-[var(--accent-brass)] hover:text-[var(--text-ivory)] disabled:opacity-50 cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
