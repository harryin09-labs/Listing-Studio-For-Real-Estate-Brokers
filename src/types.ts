export type ListingType = 'Sale' | 'Rent';

export interface HomeFacts {
  listingType: ListingType;
  homeType: string;
  localityCity: string;
  buildingSociety: string;
  carpetArea: string;
  floor: string;
  price: string;
  furnishing: string;
  possession: string;
  parking: string;
  lightFacing: string;
  amenities: string;
  nearby: string;
  contactNumber: string;
}

export type PhotoQualityFlag = 'good' | 'dark' | 'blurry' | 'tilted' | '';

export interface PhotoItem {
  id: string;
  fileName: string;
  roomName: string;
  detail: string;
  flag: PhotoQualityFlag;
  inReel: boolean;
  useAutoLight: boolean;
  width: number;
  height: number;
  originalCanvas: HTMLCanvasElement;
  fixedCanvas: HTMLCanvasElement;
  originalUrl: string;
  fixedUrl: string;
}

export type LookTheme = 'teal' | 'ivory' | 'dusk';
export type MusicMood = 'calm' | 'bright' | 'luxe' | 'off';
export type ReelMotion = 'push-in' | 'pull-out' | 'pan-left' | 'pan-right' | 'rise';

export interface ReelPage {
  page: number;
  photo: number; // 1-based index into reel photos, or 0 for price card end card
  seconds: number;
  label: string;
  on_screen: string;
  voice: string;
  motion: ReelMotion;
}

export interface ListingCopy {
  portal: string;
  instagram: string;
  whatsapp: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface PriceCardData {
  tag: string;
  price: string;
  line: string;
  facts: [string, string, string];
  cta: string;
}

export interface FactCheckItem {
  claim: string;
  source: string;
}

export interface ListingKit {
  title: string;
  style: LookTheme;
  music: Exclude<MusicMood, 'off'>;
  reel: ReelPage[];
  voice_script: string;
  listing: ListingCopy;
  faq: FaqItem[];
  price_card: PriceCardData;
  fact_check: FactCheckItem[];
  removed: string[];
}

export type PriceCardBgMode = 'collage' | 'photo' | 'plain';

export interface PriceCardSettings {
  look: LookTheme;
  bgMode: PriceCardBgMode;
  selectedPhotoIndex: number; // 0-based index into reel photos
  photoStrength: number; // 10 to 50, default 25
}

export type VoiceMode = 'record' | 'upload' | 'none';

export interface VoiceState {
  mode: VoiceMode;
  audioBlob: Blob | null;
  audioUrl: string | null;
  audioBuffer: AudioBuffer | null;
  duration: number;
  fileName: string;
  isAiVoice: boolean;
}

export interface ExportedReel {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
}

export interface StationMeta {
  number: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  elementId: string;
}

export const STATIONS: StationMeta[] = [
  {
    number: 1,
    shortTitle: 'Home facts',
    title: 'Your home facts',
    subtitle: 'The only source of truth. Google AI Studio may use nothing else.',
    elementId: 'station-1',
  },
  {
    number: 2,
    shortTitle: 'Photos and light',
    title: 'Photos and light',
    subtitle: 'Upload up to 20 photos. Auto light balances exposure and colour locally.',
    elementId: 'station-2',
  },
  {
    number: 3,
    shortTitle: 'Google AI Studio writes the kit',
    title: 'Google AI Studio writes the kit',
    subtitle: 'Fact checked reel plan, portal copy, Instagram, WhatsApp and 8 FAQs.',
    elementId: 'station-3',
  },
  {
    number: 4,
    shortTitle: 'Price card',
    title: 'Price card',
    subtitle: 'A 1080 by 1920 vertical card built from your photos and your facts.',
    elementId: 'station-4',
  },
  {
    number: 5,
    shortTitle: 'Voice',
    title: 'Voice',
    subtitle: 'Record with the teleprompter, upload an audio file, or keep captions only.',
    elementId: 'station-5',
  },
  {
    number: 6,
    shortTitle: 'Reel studio',
    title: 'Reel studio',
    subtitle: 'Preview, tweak every page, add music, and export your 30 second reel.',
    elementId: 'station-6',
  },
  {
    number: 7,
    shortTitle: 'Download the kit',
    title: 'Download the kit',
    subtitle: 'Grab the full listing kit zip or download each asset on its own.',
    elementId: 'station-7',
  },
];

export const DEFAULT_FACTS: HomeFacts = {
  listingType: 'Sale',
  homeType: '2 BHK apartment',
  localityCity: 'Wakad, Pune',
  buildingSociety: '',
  carpetArea: '850',
  floor: '7th of 14',
  price: '₹85 lakh',
  furnishing: 'Semi furnished',
  possession: 'Ready to move',
  parking: '1 covered car park',
  lightFacing: 'East facing with morning sun in the living room',
  amenities: "Lift, power backup, gym, children's play area, 24 hour security",
  nearby: 'Walking distance to a supermarket and a bus stop',
  contactNumber: '0000000000',
};
