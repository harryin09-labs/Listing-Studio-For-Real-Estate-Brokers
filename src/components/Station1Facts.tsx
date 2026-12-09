import { Check } from 'lucide-react';
import { HomeFacts, ListingType } from '../types';
import { playClickTick } from '../utils/sound';

interface Station1FactsProps {
  facts: HomeFacts;
  onChange: (next: HomeFacts) => void;
  isDone: boolean;
  onComplete: () => void;
}

export default function Station1Facts({ facts, onChange, isDone, onComplete }: Station1FactsProps) {
  const update = (key: keyof HomeFacts, value: string) => {
    onChange({ ...facts, [key]: value });
  };

  const setListingType = (type: ListingType) => {
    playClickTick();
    onChange({ ...facts, listingType: type });
  };

  const inputClass =
    'w-full rounded-xl border border-[var(--border-teal)] bg-[var(--bg-base)] px-3.5 py-2.5 text-sm text-[var(--text-ivory)] placeholder-[var(--text-soft)]/45 transition-colors focus:border-[var(--accent-brass)] focus:outline-none';
  const labelClass = 'mb-1.5 block text-xs font-medium text-[var(--text-soft)]';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-teal)]/80 bg-[var(--bg-base)]/70 px-4 py-3 text-xs text-[var(--text-soft)]">
        <span>Example values. Replace them with your own home.</span>
        <div className="inline-flex rounded-lg border border-[var(--border-teal)] bg-[var(--bg-panel)] p-1">
          {(['Sale', 'Rent'] as ListingType[]).map((mode) => {
            const active = facts.listingType === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setListingType(mode)}
                className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#D4AF6A] text-[#071A1C]'
                    : 'text-[var(--text-soft)] hover:text-[var(--text-ivory)]'
                }`}
              >
                {mode}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="f-homeType" className={labelClass}>
            Home type
          </label>
          <input
            id="f-homeType"
            type="text"
            value={facts.homeType}
            onChange={(e) => update('homeType', e.target.value)}
            placeholder="e.g. 2 BHK apartment"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="f-localityCity" className={labelClass}>
            Locality and city
          </label>
          <input
            id="f-localityCity"
            type="text"
            value={facts.localityCity}
            onChange={(e) => update('localityCity', e.target.value)}
            placeholder="e.g. Wakad, Pune"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="f-buildingSociety" className={labelClass}>
            Building or society (optional)
          </label>
          <input
            id="f-buildingSociety"
            type="text"
            value={facts.buildingSociety}
            onChange={(e) => update('buildingSociety', e.target.value)}
            placeholder="Leave blank if confidential"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="f-price" className={labelClass}>
            Price
          </label>
          <input
            id="f-price"
            type="text"
            value={facts.price}
            onChange={(e) => update('price', e.target.value)}
            placeholder="e.g. ₹85 lakh or ₹32,000 / mo"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="f-carpetArea" className={labelClass}>
            Carpet area in sq ft
          </label>
          <input
            id="f-carpetArea"
            type="text"
            value={facts.carpetArea}
            onChange={(e) => update('carpetArea', e.target.value)}
            placeholder="e.g. 850"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="f-floor" className={labelClass}>
            Floor
          </label>
          <input
            id="f-floor"
            type="text"
            value={facts.floor}
            onChange={(e) => update('floor', e.target.value)}
            placeholder="e.g. 7th of 14"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="f-furnishing" className={labelClass}>
            Furnishing
          </label>
          <input
            id="f-furnishing"
            type="text"
            value={facts.furnishing}
            onChange={(e) => update('furnishing', e.target.value)}
            placeholder="e.g. Semi furnished"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="f-possession" className={labelClass}>
            Possession
          </label>
          <input
            id="f-possession"
            type="text"
            value={facts.possession}
            onChange={(e) => update('possession', e.target.value)}
            placeholder="e.g. Ready to move"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="f-parking" className={labelClass}>
            Parking
          </label>
          <input
            id="f-parking"
            type="text"
            value={facts.parking}
            onChange={(e) => update('parking', e.target.value)}
            placeholder="e.g. 1 covered car park"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="f-contactNumber" className={labelClass}>
            Contact number
          </label>
          <input
            id="f-contactNumber"
            type="text"
            value={facts.contactNumber}
            onChange={(e) => update('contactNumber', e.target.value)}
            placeholder="10 digit phone or WhatsApp number"
            className={`${inputClass} font-mono-label tabular-nums`}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="f-lightFacing" className={labelClass}>
            Light and facing
          </label>
          <input
            id="f-lightFacing"
            type="text"
            value={facts.lightFacing}
            onChange={(e) => update('lightFacing', e.target.value)}
            placeholder="e.g. East facing with morning sun in the living room"
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="f-amenities" className={labelClass}>
            Amenities
          </label>
          <textarea
            id="f-amenities"
            rows={2}
            value={facts.amenities}
            onChange={(e) => update('amenities', e.target.value)}
            placeholder="List only verified society amenities"
            className={`${inputClass} resize-y`}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="f-nearby" className={labelClass}>
            Nearby
          </label>
          <input
            id="f-nearby"
            type="text"
            value={facts.nearby}
            onChange={(e) => update('nearby', e.target.value)}
            placeholder="e.g. Walking distance to a supermarket and a bus stop"
            className={inputClass}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-teal)]/60 pt-4">
        <p className="text-xs text-[var(--text-soft)]">
          {facts.contactNumber.trim() === '0000000000'
            ? 'Remember to replace 0000000000 with your real WhatsApp number before posting.'
            : 'Every fact above feeds directly into your reel, price card and copy.'}
        </p>

        <button
          type="button"
          onClick={onComplete}
          className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-2.5 text-sm font-semibold text-[#071A1C] transition-colors hover:bg-[#E2C17F] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Check className="h-4 w-4" />
          <span>{isDone ? 'Facts updated' : 'Facts are ready'}</span>
        </button>
      </div>
    </div>
  );
}
