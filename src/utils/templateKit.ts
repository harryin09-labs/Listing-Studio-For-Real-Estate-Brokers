import {
  HomeFacts,
  ListingKit,
  LookTheme,
  MusicMood,
  PhotoItem,
  ReelMotion,
  ReelPage,
} from '../types';

export function sanitizeNoDashes(text: string): string {
  return text.replace(/[—–]/g, ', ');
}

export function sanitizeKitObject(kit: ListingKit): ListingKit {
  const clean = <T>(val: T): T => {
    if (typeof val === 'string') return sanitizeNoDashes(val) as unknown as T;
    if (Array.isArray(val)) return val.map(clean) as unknown as T;
    if (val && typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        out[k] = clean(v);
      }
      return out as T;
    }
    return val;
  };
  return clean(kit);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

const VALID_STYLES: LookTheme[] = ['teal', 'ivory', 'dusk'];
const VALID_MUSIC: Array<Exclude<MusicMood, 'off'>> = ['calm', 'bright', 'luxe'];
const VALID_MOTIONS: ReelMotion[] = ['push-in', 'pull-out', 'pan-left', 'pan-right', 'rise'];

export function normalizeKit(raw: unknown, facts: HomeFacts, reelPhotos: PhotoItem[]): ListingKit {
  const fallback = buildTemplateKit(facts, reelPhotos);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Record<string, unknown>;

  const style = VALID_STYLES.includes(obj.style as LookTheme) ? (obj.style as LookTheme) : fallback.style;
  const music = VALID_MUSIC.includes(obj.music as Exclude<MusicMood, 'off'>)
    ? (obj.music as Exclude<MusicMood, 'off'>)
    : fallback.music;

  const rawReel = Array.isArray(obj.reel) ? obj.reel : [];
  const reel: ReelPage[] =
    rawReel.length >= 2
      ? rawReel.map((item, idx) => {
          const p = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          const isLast = idx === rawReel.length - 1;
          const photoNum = typeof p.photo === 'number' && Number.isFinite(p.photo) ? Math.max(0, Math.round(p.photo)) : isLast ? 0 : idx + 1;
          const seconds =
            typeof p.seconds === 'number' && Number.isFinite(p.seconds)
              ? Math.max(1.5, Math.min(12, Math.round(p.seconds * 10) / 10))
              : isLast || idx === 0
              ? 4
              : 4;
          const motion = VALID_MOTIONS.includes(p.motion as ReelMotion)
            ? (p.motion as ReelMotion)
            : VALID_MOTIONS[idx % VALID_MOTIONS.length];

          return {
            page: idx + 1,
            photo: photoNum,
            seconds,
            label: typeof p.label === 'string' && p.label.trim() ? p.label.trim() : isLast ? 'Book a visit' : `Room ${idx + 1}`,
            on_screen: typeof p.on_screen === 'string' ? p.on_screen.trim() : '',
            voice: typeof p.voice === 'string' ? p.voice.trim() : '',
            motion,
          };
        })
      : fallback.reel;

  const rawListing = (obj.listing && typeof obj.listing === 'object' ? obj.listing : {}) as Record<string, unknown>;
  const rawPriceCard = (obj.price_card && typeof obj.price_card === 'object' ? obj.price_card : {}) as Record<string, unknown>;
  const rawFacts = Array.isArray(rawPriceCard.facts) ? rawPriceCard.facts.map((f) => String(f ?? '').trim()) : [];
  const cardFacts: [string, string, string] = [
    rawFacts[0] || fallback.price_card.facts[0],
    rawFacts[1] || fallback.price_card.facts[1],
    rawFacts[2] || fallback.price_card.facts[2],
  ];

  const rawFaq = Array.isArray(obj.faq)
    ? obj.faq
        .filter((f) => f && typeof f === 'object')
        .map((f) => {
          const item = f as Record<string, unknown>;
          return {
            q: String(item.q ?? '').trim(),
            a: String(item.a ?? 'Please ask the owner.').trim() || 'Please ask the owner.',
          };
        })
        .filter((f) => f.q)
    : [];

  const faq = rawFaq.length > 0 ? rawFaq : fallback.faq;

  const rawFactCheck = Array.isArray(obj.fact_check)
    ? obj.fact_check
        .filter((f) => f && typeof f === 'object')
        .map((f) => {
          const item = f as Record<string, unknown>;
          return {
            claim: String(item.claim ?? '').trim(),
            source: String(item.source ?? '').trim(),
          };
        })
        .filter((f) => f.claim)
    : fallback.fact_check;

  const removed = Array.isArray(obj.removed)
    ? obj.removed.map((r) => String(r ?? '').trim()).filter(Boolean)
    : fallback.removed;

  const voiceScript =
    typeof obj.voice_script === 'string' && obj.voice_script.trim()
      ? obj.voice_script.trim()
      : reel
          .map((p) => p.voice)
          .filter(Boolean)
          .join(' ');

  return sanitizeKitObject({
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : fallback.title,
    style,
    music,
    reel,
    voice_script: voiceScript,
    listing: {
      portal: typeof rawListing.portal === 'string' && rawListing.portal.trim() ? rawListing.portal.trim() : fallback.listing.portal,
      instagram:
        typeof rawListing.instagram === 'string' && rawListing.instagram.trim()
          ? rawListing.instagram.trim()
          : fallback.listing.instagram,
      whatsapp:
        typeof rawListing.whatsapp === 'string' && rawListing.whatsapp.trim()
          ? rawListing.whatsapp.trim()
          : fallback.listing.whatsapp,
    },
    faq,
    price_card: {
      tag: typeof rawPriceCard.tag === 'string' && rawPriceCard.tag.trim() ? rawPriceCard.tag.trim() : fallback.price_card.tag,
      price: typeof rawPriceCard.price === 'string' && rawPriceCard.price.trim() ? rawPriceCard.price.trim() : fallback.price_card.price,
      line: typeof rawPriceCard.line === 'string' && rawPriceCard.line.trim() ? rawPriceCard.line.trim() : fallback.price_card.line,
      facts: cardFacts,
      cta: typeof rawPriceCard.cta === 'string' && rawPriceCard.cta.trim() ? rawPriceCard.cta.trim() : fallback.price_card.cta,
    },
    fact_check: rawFactCheck,
    removed,
  });
}

/**
 * Redistributes page durations proportionally by each page's voice word count
 * when a recorded or uploaded voice track is loaded, plus 0.9s hold at the end.
 */
export function applyVoiceTimingToReel(reel: ReelPage[], audioDurationSeconds: number): ReelPage[] {
  if (!reel.length || !Number.isFinite(audioDurationSeconds) || audioDurationSeconds <= 0.5) {
    return reel;
  }

  const weights = reel.map((page) => Math.max(2, countWords(page.voice)));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  return reel.map((page, idx) => {
    const isLast = idx === reel.length - 1;
    const share = (weights[idx] / totalWeight) * audioDurationSeconds;
    const rawSec = isLast ? share + 0.9 : share;
    const rounded = Math.max(1.8, Math.round(rawSec * 10) / 10);
    return {
      ...page,
      seconds: rounded,
    };
  });
}

/**
 * Deterministic template builder ("Build a template without AI") strictly obeying
 * every KIT RULE, zero invented facts, zero em/en dashes.
 */
export function buildTemplateKit(facts: HomeFacts, reelPhotos: PhotoItem[]): ListingKit {
  const tag = facts.listingType === 'Rent' ? 'For rent' : 'For sale';
  const homeType = facts.homeType.trim() || 'Home';
  const locality = facts.localityCity.trim() || 'Your locality';
  const price = facts.price.trim() || 'Price on request';
  const contact = facts.contactNumber.trim() || '0000000000';
  const areaText = facts.carpetArea.trim() ? `${facts.carpetArea.trim()} sq ft carpet` : 'Carpet area on request';
  const floorText = facts.floor.trim() ? `Floor ${facts.floor.trim()}` : 'Floor details on request';
  const possessionText = facts.possession.trim() || 'Possession on request';

  const photoCount = Math.max(3, Math.min(8, reelPhotos.length || 4));
  const middleCount = Math.max(1, photoCount - 1);
  // Page 1 is 4s, end card (photo 0) is 4s, remaining 22s shared by middle photo pages
  const remaining = 22;
  const baseMiddleSec = Math.floor((remaining / middleCount) * 10) / 10;

  const motions: ReelMotion[] = ['push-in', 'pan-right', 'pull-out', 'pan-left', 'rise'];
  const pages: ReelPage[] = [];

  for (let i = 0; i < photoCount; i++) {
    const photo = reelPhotos[i];
    const roomName = (photo?.roomName || `Space ${i + 1}`).trim();
    const isFirst = i === 0;
    const isSecondToLast = i === photoCount - 1;

    let seconds = isFirst ? 4 : baseMiddleSec;
    if (isSecondToLast && photoCount > 1) {
      const usedBefore = 4 + baseMiddleSec * (middleCount - 1);
      seconds = Math.max(2, Math.round((26 - usedBefore) * 10) / 10);
    }

    let label = roomName.split(/\s+/).slice(0, 3).join(' ');
    let onScreen = roomName.split(/\s+/).slice(0, 5).join(' ');
    let voice = `Step into the ${roomName.toLowerCase()} with practical space for daily living.`;

    if (isFirst) {
      label = tag;
      onScreen = `${homeType} in ${locality}`.split(/\s+/).slice(0, 5).join(' ');
      voice = `Take a look at this ${homeType} in ${locality}.`;
    } else if (isSecondToLast) {
      label = 'Key details';
      const parts = [
        facts.carpetArea.trim() ? `${facts.carpetArea.trim()} sq ft` : '',
        facts.floor.trim() ? `floor ${facts.floor.trim()}` : '',
      ].filter(Boolean);
      onScreen = parts.join(', ') || possessionText;
      const spokenPieces = [
        facts.carpetArea.trim() ? `${facts.carpetArea.trim()} square feet carpet area` : '',
        facts.floor.trim() ? `on floor ${facts.floor.trim()}` : '',
        facts.possession.trim() ? facts.possession.trim().toLowerCase() : '',
      ].filter(Boolean);
      voice = spokenPieces.length > 0 ? `It offers ${spokenPieces.join(', ')}.` : `Check the full home details with us.`;
    } else if (i === 1 && facts.lightFacing.trim()) {
      onScreen = facts.lightFacing.trim().split(/\s+/).slice(0, 5).join(' ');
      voice = `Enjoy ${facts.lightFacing.trim().toLowerCase()} every morning.`;
    } else if (i === 2 && facts.furnishing.trim()) {
      onScreen = `${facts.furnishing.trim()} interiors`.split(/\s+/).slice(0, 5).join(' ');
      voice = `This space comes ${facts.furnishing.trim().toLowerCase()} and ready for your family.`;
    }

    pages.push({
      page: i + 1,
      photo: i + 1,
      seconds,
      label,
      on_screen: onScreen,
      voice,
      motion: motions[i % motions.length],
    });
  }

  // Final end card page (photo 0)
  pages.push({
    page: photoCount + 1,
    photo: 0,
    seconds: 4,
    label: 'Book a visit',
    on_screen: `WhatsApp ${contact}`,
    voice: `Message on WhatsApp at ${contact} to book your visit today.`,
    motion: 'push-in',
  });

  const voiceScript = pages.map((p) => p.voice).join(' ');

  const factPairs: Array<{ claim: string; source: string }> = [
    { claim: `${homeType} ${tag.toLowerCase()} in ${locality}`, source: 'Home type, Listing type, Locality and city' },
    { claim: `Price listed at ${price}`, source: 'Price' },
  ];

  const removed: string[] = [];
  if (facts.buildingSociety.trim()) {
    factPairs.push({ claim: `Located in ${facts.buildingSociety.trim()}`, source: 'Building or society' });
  } else {
    removed.push('Building or society name (left blank in home facts)');
  }
  if (facts.carpetArea.trim()) {
    factPairs.push({ claim: `${facts.carpetArea.trim()} sq ft carpet area`, source: 'Carpet area' });
  } else {
    removed.push('Carpet area');
  }
  if (facts.floor.trim()) {
    factPairs.push({ claim: `Situated on ${facts.floor.trim()} floor`, source: 'Floor' });
  } else {
    removed.push('Floor number');
  }
  if (facts.furnishing.trim()) {
    factPairs.push({ claim: `${facts.furnishing.trim()} condition`, source: 'Furnishing' });
  } else {
    removed.push('Furnishing status');
  }
  if (facts.possession.trim()) {
    factPairs.push({ claim: `${facts.possession.trim()}`, source: 'Possession' });
  } else {
    removed.push('Possession timeline');
  }
  if (facts.parking.trim()) {
    factPairs.push({ claim: facts.parking.trim(), source: 'Parking' });
  } else {
    removed.push('Parking availability');
  }
  if (facts.lightFacing.trim()) {
    factPairs.push({ claim: facts.lightFacing.trim(), source: 'Light and facing' });
  }
  if (facts.amenities.trim()) {
    factPairs.push({ claim: `Society amenities: ${facts.amenities.trim()}`, source: 'Amenities' });
  }
  if (facts.nearby.trim()) {
    factPairs.push({ claim: `Nearby access: ${facts.nearby.trim()}`, source: 'Nearby' });
  }
  removed.push('Monthly maintenance charges, RERA registration number, and age of construction (not in home facts)');

  const societyPhrase = facts.buildingSociety.trim() ? ` at ${facts.buildingSociety.trim()}` : '';
  const portalSentences = [
    `This well planned ${homeType} is available ${tag.toLowerCase()} in ${locality}${societyPhrase}, priced at ${price}.`,
    facts.carpetArea.trim() || facts.floor.trim()
      ? `The home offers ${facts.carpetArea.trim() ? `${facts.carpetArea.trim()} sq ft of carpet area` : 'a comfortable layout'}${facts.floor.trim() ? ` on the ${facts.floor.trim()} floor` : ''}.`
      : '',
    facts.furnishing.trim() || facts.possession.trim()
      ? `It is ${facts.furnishing.trim() ? facts.furnishing.trim().toLowerCase() : 'maintained neatly'} and ${facts.possession.trim() ? facts.possession.trim().toLowerCase() : 'available for visits'}.`
      : '',
    facts.lightFacing.trim() ? `${facts.lightFacing.trim()}.` : '',
    facts.parking.trim() ? `Parking includes ${facts.parking.trim().toLowerCase()}.` : '',
    facts.amenities.trim() ? `Residents have access to ${facts.amenities.trim().toLowerCase()}.` : '',
    facts.nearby.trim() ? `For daily convenience, it is ${facts.nearby.trim().toLowerCase()}.` : '',
    `Please contact ${contact} on WhatsApp or call to schedule a personal walkthrough of the home.`,
  ]
    .filter(Boolean)
    .join(' ');

  const cityTag = locality
    .split(',')[0]
    .replace(/[^a-zA-Z0-9]/g, '');
  const secondTag = (locality.split(',')[1] || 'India').replace(/[^a-zA-Z0-9]/g, '');

  const instagram = `${homeType} ${tag.toLowerCase()} in ${locality} at ${price}. ${facts.carpetArea.trim() ? `${facts.carpetArea.trim()} sq ft carpet, ` : ''}${facts.possession.trim() || 'Ready for visits'}. Would you like a private walkthrough this weekend?\n#${cityTag || 'Home'}RealEstate #${secondTag || 'India'}Homes #Property${facts.listingType} #IndianRealEstate #HomeTour #${homeType.replace(/[^a-zA-Z0-9]/g, '') || 'Apartment'} #HouseHunting #ListingWalkthrough`;

  const whatsapp = `${tag}: ${homeType} in ${locality}${societyPhrase}. Price: ${price}. ${[
    facts.carpetArea.trim() ? `${facts.carpetArea.trim()} sq ft carpet` : '',
    facts.floor.trim() ? `Floor ${facts.floor.trim()}` : '',
    facts.furnishing.trim(),
    facts.possession.trim(),
    facts.parking.trim(),
  ]
    .filter(Boolean)
    .join(', ')}. Message or call ${contact} to book a visit.`;

  const faq = [
    {
      q: 'What is the asking price?',
      a: facts.price.trim() ? `The asking price is ${facts.price.trim()}.` : 'Please ask the owner.',
    },
    {
      q: 'What is the carpet area and floor?',
      a:
        facts.carpetArea.trim() || facts.floor.trim()
          ? `${facts.carpetArea.trim() ? `${facts.carpetArea.trim()} sq ft carpet area` : 'Carpet area not specified'}${facts.floor.trim() ? `, on the ${facts.floor.trim()} floor` : ''}.`
          : 'Please ask the owner.',
    },
    {
      q: 'Is the home ready for possession?',
      a: facts.possession.trim() ? `${facts.possession.trim()}.` : 'Please ask the owner.',
    },
    {
      q: 'What is the furnishing status?',
      a: facts.furnishing.trim() ? `The home is ${facts.furnishing.trim().toLowerCase()}.` : 'Please ask the owner.',
    },
    {
      q: 'Is parking included?',
      a: facts.parking.trim() ? `Yes, ${facts.parking.trim().toLowerCase()}.` : 'Please ask the owner.',
    },
    {
      q: 'Which direction does the home face?',
      a: facts.lightFacing.trim() ? `${facts.lightFacing.trim()}.` : 'Please ask the owner.',
    },
    {
      q: 'What amenities are available in the society?',
      a: facts.amenities.trim() ? `${facts.amenities.trim()}.` : 'Please ask the owner.',
    },
    {
      q: 'What are the monthly maintenance charges and RERA details?',
      a: 'Please ask the owner.',
    },
  ];

  const cardFacts: [string, string, string] = [
    facts.carpetArea.trim() ? `${facts.carpetArea.trim()} sq ft carpet` : floorText,
    facts.furnishing.trim() || floorText,
    facts.possession.trim() || areaText,
  ];

  return sanitizeKitObject({
    title: `${homeType} in ${locality}`,
    style: 'teal',
    music: 'calm',
    reel: pages,
    voice_script: voiceScript,
    listing: {
      portal: portalSentences,
      instagram,
      whatsapp,
    },
    faq,
    price_card: {
      tag,
      price,
      line: `${homeType} in ${locality}`,
      facts: cardFacts,
      cta: `Book a visit, WhatsApp ${contact}`,
    },
    fact_check: factPairs,
    removed,
  });
}
