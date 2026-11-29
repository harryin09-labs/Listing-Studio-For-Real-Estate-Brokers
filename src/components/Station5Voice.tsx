import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Mic,
  Square,
  Upload,
  VolumeX,
} from 'lucide-react';
import { VoiceMode, VoiceState } from '../types';
import { countWords } from '../utils/templateKit';
import { playClickTick } from '../utils/sound';

interface Station5VoiceProps {
  voiceScript: string;
  onChangeScript: (next: string) => void;
  voiceState: VoiceState;
  onChangeVoice: (next: VoiceState, newDuration?: number) => void;
  isDone: boolean;
  onComplete: () => void;
}

async function decodeAudioFile(blob: Blob): Promise<{ buffer: AudioBuffer | null; duration: number }> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return { buffer: null, duration: 0 };

  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    return { buffer: decoded, duration: decoded.duration };
  } catch {
    return { buffer: null, duration: 0 };
  } finally {
    void ctx.close();
  }
}

export default function Station5Voice({
  voiceScript,
  onChangeScript,
  voiceState,
  onChangeVoice,
  isDone,
  onComplete,
}: Station5VoiceProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [micError, setMicError] = useState('');
  const [uploadError, setUploadError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const words = countWords(voiceScript);
  const inWordRange = words >= 55 && words <= 70;

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const switchTab = (mode: VoiceMode) => {
    playClickTick();
    setMicError('');
    setUploadError('');
    if (mode === 'none') {
      onChangeVoice({
        ...voiceState,
        mode: 'none',
        isAiVoice: false,
      });
    } else if (mode === 'record') {
      onChangeVoice({
        ...voiceState,
        mode: 'record',
        isAiVoice: false,
      });
    } else {
      onChangeVoice({
        ...voiceState,
        mode: 'upload',
      });
    }
  };

  const startRecording = async () => {
    playClickTick();
    setMicError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('Record on your phone and use Upload audio');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', ''];
      const chosenMime = mimeCandidates.find((m) => !m || MediaRecorder.isTypeSupported(m)) ?? '';
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        const blobType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        if (voiceState.audioUrl) URL.revokeObjectURL(voiceState.audioUrl);
        const url = URL.createObjectURL(blob);
        const { buffer, duration } = await decodeAudioFile(blob);

        const ext = blobType.includes('mp4') ? 'm4a' : 'webm';
        onChangeVoice(
          {
            mode: 'record',
            audioBlob: blob,
            audioUrl: url,
            audioBuffer: buffer,
            duration,
            fileName: `voice-recording.${ext}`,
            isAiVoice: false, // Always unticked for a recording
          },
          duration > 0 ? duration : undefined
        );
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setMicError('Record on your phone and use Upload audio');
    }
  };

  const stopRecording = () => {
    playClickTick();
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    try {
      if (voiceState.audioUrl) URL.revokeObjectURL(voiceState.audioUrl);
      const url = URL.createObjectURL(file);
      const { buffer, duration } = await decodeAudioFile(file);
      if (!buffer && duration === 0) {
        setUploadError('Could not decode this audio file. Please upload a standard wav, mp3, m4a or webm file.');
        return;
      }

      playClickTick();
      onChangeVoice(
        {
          mode: 'upload',
          audioBlob: file,
          audioUrl: url,
          audioBuffer: buffer,
          duration,
          fileName: file.name,
          isAiVoice: false, // Unticked by default for an upload; user ticks if AI
        },
        duration > 0 ? duration : undefined
      );
    } catch {
      setUploadError('Could not read this audio file. Try wav, mp3, m4a or webm.');
    } finally {
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const tabs: Array<{ id: VoiceMode; label: string }> = [
    { id: 'record', label: 'Record my voice' },
    { id: 'upload', label: 'Upload audio' },
    { id: 'none', label: 'No voice' },
  ];

  return (
    <div className="space-y-6">
      {/* Editable Voice Script with Live Word Count */}
      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="voice-script-box" className="text-xs font-medium text-[#BFD3CF]">
            Voice script
          </label>
          <span
            className={`font-mono-label text-xs tabular-nums ${
              inWordRange ? 'text-[#9CD3B0]' : 'text-[#D4AF6A]'
            }`}
          >
            {words} words · aim 55 to 70
          </span>
        </div>
        <textarea
          id="voice-script-box"
          rows={4}
          value={voiceScript}
          onChange={(e) => onChangeScript(e.target.value)}
          placeholder="Your 30 second walkthrough narration appears here once Station 3 writes the kit."
          className="w-full rounded-xl border border-[#2A5458] bg-[#071A1C] p-3.5 text-sm leading-relaxed text-[#F5EFE3] placeholder-[#BFD3CF]/45 focus:border-[#D4AF6A] focus:outline-none"
        />
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#2A5458] bg-[#071A1C] p-1.5">
        {tabs.map((tab) => {
          const active = voiceState.mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#D4AF6A] text-[#071A1C]'
                  : 'text-[#BFD3CF] hover:bg-[#0F2E2E] hover:text-[#F5EFE3]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Record My Voice */}
      {voiceState.mode === 'record' && (
        <div className="space-y-4 rounded-2xl border border-[#2A5458] bg-[#071A1C]/80 p-5">
          {/* Large Teleprompter */}
          <div className="rounded-xl border border-[#2A5458]/80 bg-[#0B2224] p-5">
            <p className="font-mono-label mb-2 text-[11px] uppercase tracking-widest text-[#D4AF6A]">
              Teleprompter
            </p>
            <p className="font-display text-xl leading-relaxed font-medium text-[#F5EFE3] sm:text-2xl">
              {voiceScript.trim() || 'Write your kit in Station 3 or type your narration above to read from this teleprompter.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!isRecording ? (
              <button
                type="button"
                onClick={() => void startRecording()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-2.5 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] whitespace-nowrap cursor-pointer"
              >
                <Mic className="h-4 w-4" />
                <span>Start</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A] bg-[#D4AF6A]/20 px-5 py-2.5 text-sm font-semibold text-[#F5EFE3] transition-colors hover:bg-[#D4AF6A]/30 whitespace-nowrap cursor-pointer"
              >
                <Square className="h-4 w-4 fill-current text-[#D4AF6A]" />
                <span>Stop ({recordSeconds}s)</span>
              </button>
            )}

            {voiceState.audioUrl && !isRecording && (
              <span className="font-mono-label text-xs text-[#9CD3B0] tabular-nums">
                Recorded {voiceState.duration.toFixed(1)}s · Page timings updated (+0.9s end hold)
              </span>
            )}
          </div>

          {micError && (
            <div className="rounded-xl border border-[#D4AF6A]/65 bg-[#D4AF6A]/10 px-4 py-2.5 text-xs font-medium text-[#F5EFE3]">
              {micError}
            </div>
          )}

          {voiceState.audioUrl && (
            <div className="pt-1">
              <audio controls src={voiceState.audioUrl} className="w-full" />
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Upload Audio */}
      {voiceState.mode === 'upload' && (
        <div className="space-y-4 rounded-2xl border border-[#2A5458] bg-[#071A1C]/80 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={uploadInputRef}
              type="file"
              accept=".wav,.mp3,.m4a,.webm,audio/wav,audio/mpeg,audio/mp4,audio/webm"
              onChange={(e) => void handleAudioUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => uploadInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-2.5 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] whitespace-nowrap cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Choose wav, mp3, m4a or webm</span>
            </button>
            {voiceState.fileName && voiceState.audioUrl && (
              <span className="font-mono-label text-xs text-[#9CD3B0] tabular-nums">
                {voiceState.fileName} ({voiceState.duration.toFixed(1)}s)
              </span>
            )}
          </div>

          <p className="text-xs leading-relaxed text-[#BFD3CF]">
            Free AI voice: open aistudio.google.com, choose Generate speech, paste the script, download the audio and upload it here.
          </p>

          {uploadError && (
            <div className="rounded-xl border border-[#D4AF6A]/65 bg-[#D4AF6A]/10 px-4 py-2.5 text-xs font-medium text-[#F5EFE3]">
              {uploadError}
            </div>
          )}

          {voiceState.audioUrl && (
            <div className="pt-1">
              <audio controls src={voiceState.audioUrl} className="w-full" />
            </div>
          )}
        </div>
      )}

      {/* Tab 3: No Voice */}
      {voiceState.mode === 'none' && (
        <div className="flex items-center gap-3 rounded-2xl border border-[#2A5458] bg-[#071A1C]/80 p-5 text-sm text-[#BFD3CF]">
          <VolumeX className="h-5 w-5 shrink-0 text-[#D4AF6A]" />
          <span>Captions and music only. Your reel will keep the 30 second timing with on screen captions and soft background music.</span>
        </div>
      )}

      {/* AI Voice Disclosure Checkbox (hidden for No voice) */}
      {voiceState.mode !== 'none' && (
        <label className="flex items-start gap-3 rounded-xl border border-[#2A5458] bg-[#071A1C]/60 px-4 py-3 text-sm text-[#F5EFE3] cursor-pointer">
          <input
            type="checkbox"
            checked={voiceState.isAiVoice}
            onChange={(e) => {
              playClickTick();
              onChangeVoice({ ...voiceState, isAiVoice: e.target.checked });
            }}
            className="mt-0.5 h-4 w-4 accent-[#D4AF6A] cursor-pointer"
          />
          <div>
            <span className="font-medium">This is an AI voice</span>
            <p className="mt-0.5 text-xs text-[#BFD3CF]">
              When ticked, every reel page shows a small &quot;Voice created with AI&quot; pill at the top right and the Instagram caption ends with &quot;Voice created with AI.&quot;
            </p>
          </div>
        </label>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#2A5458]/60 pt-4">
        <p className="text-xs text-[#BFD3CF]">
          {voiceState.mode !== 'none' && voiceState.duration > 0
            ? 'Reel page timings and captions are synced to your voice duration.'
            : 'Choose a voice option above or continue with captions and music only.'}
        </p>

        <button
          type="button"
          onClick={onComplete}
          className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-2.5 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Check className="h-4 w-4" />
          <span>{isDone ? 'Voice ready' : 'Continue with this voice'}</span>
        </button>
      </div>
    </div>
  );
}
