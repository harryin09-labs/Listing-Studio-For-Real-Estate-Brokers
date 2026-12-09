import type { HomeFacts, ListingKit, LookTheme, MusicMood, PhotoItem, PriceCardBgMode, VoiceState } from '../types';
import { processUploadedPhoto } from './lightFix';
import { decodeAudio } from './voice';

interface Project {
  facts: HomeFacts;
  kit: ListingKit | null;
  look: LookTheme;
  music: MusicMood;
  bg: PriceCardBgMode | 'auto';
  photoIndex: number;
  strength: number;
  completed: boolean[];
  active: number;
  demo: boolean;
}

interface Draft extends Project {
  version: 1;
  photos: Array<{
    file: File;
    details: Pick<PhotoItem, 'id' | 'roomName' | 'detail' | 'flag' | 'inReel' | 'useAutoLight'>;
  }>;
  voice: Omit<VoiceState, 'audioUrl' | 'audioBuffer'>;
}

async function accessDraft<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('listing-studio', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('drafts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction('drafts', mode);
      const request = operation(transaction.objectStore('drafts'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function saveDraft(project: Project, photos: PhotoItem[], voice: VoiceState) {
  const storedPhotos: Draft['photos'] = [];
  for (const { originalCanvas, fileName, id, roomName, detail, flag, inReel, useAutoLight } of photos) {
    const blob = await new Promise<Blob>((resolve, reject) => {
      originalCanvas.toBlob((image) => image ? resolve(image) : reject(new Error('Could not save a photo.')));
    });
    storedPhotos.push({
      file: new File([blob], fileName, { type: blob.type }),
      details: { id, roomName, detail, flag, inReel, useAutoLight },
    });
  }
  const { audioBlob, duration, fileName, mode, isAiVoice } = voice;
  const draft: Draft = {
    ...project,
    version: 1,
    completed: project.completed.map((done, index) => index < 5 && done),
    photos: storedPhotos,
    voice: { audioBlob: mode === 'none' ? null : audioBlob, duration, fileName, mode, isAiVoice },
  };
  await accessDraft('readwrite', (store) => store.put(draft, 'current'));
}

export async function loadDraft() {
  const draft = await accessDraft<Draft | undefined>('readonly', (store) => store.get('current'));
  if (!draft || draft.version !== 1) return null;

  const photos: PhotoItem[] = [];
  for (const { file, details } of draft.photos) {
    const photo = await processUploadedPhoto(file, photos.length, details.inReel);
    photos.push({ ...photo, ...details });
  }
  const data = draft.voice;
  const decoded = data.audioBlob && await decodeAudio(await data.audioBlob.arrayBuffer());
  const voice: VoiceState = {
    ...data,
    audioUrl: data.audioBlob ? URL.createObjectURL(data.audioBlob) : null,
    audioBuffer: decoded ? decoded.buffer : null,
  };
  return { ...draft, photos, voice };
}

export async function clearDraft() {
  await accessDraft('readwrite', (store) => store.delete('current'));
}
