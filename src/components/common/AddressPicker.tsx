import React, { useEffect, useState } from 'react';
import { IRAN_PROVINCES } from '../../data/iranDivisions';
import { SelectWithOther } from './SelectWithOther';

type Localities = Record<string, { c: string[]; v: string[] }>;
const cache = new Map<string, Promise<Localities>>();

/** فهرست شهرها و روستاهای یک استان (یک بار بارگذاری و نگه داشته می‌شود) */
const loadProvince = (id: string): Promise<Localities> => {
  if (!cache.has(id)) {
    cache.set(
      id,
      fetch(`${import.meta.env.BASE_URL}geo/p${id}.json`)
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => {
          cache.delete(id);
          return {};
        })
    );
  }
  return cache.get(id)!;
};

export interface AddressValue {
  province: string;
  county: string;
  locality: string;
}

interface Props {
  value: AddressValue;
  onChange: (v: AddressValue) => void;
  className?: string;
}

const field = 'w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white';
const label = 'block text-xs font-semibold text-slate-700 mb-1';

/**
 * انتخاب نشانی سه‌مرحله‌ای: استان ← شهرستان ← شهر یا روستا.
 * اگر نامی در فهرست نبود، با گزینه «دیگر» دستی نوشته می‌شود.
 */
export const AddressPicker: React.FC<Props> = ({ value, onChange, className = 'grid grid-cols-1 sm:grid-cols-3 gap-3' }) => {
  const province = IRAN_PROVINCES.find((p) => p.name === value.province);
  const [locs, setLocs] = useState<Localities>({});

  useEffect(() => {
    let live = true;
    setLocs({});
    if (province) loadProvince(province.id).then((d) => live && setLocs(d));
    return () => {
      live = false;
    };
  }, [province?.id]);

  const entry = locs[value.county];

  return (
    <div className={className}>
      <div>
        <label className={label}>استان</label>
        <SelectWithOther
          value={value.province}
          onChange={(p) => onChange({ province: p, county: '', locality: '' })}
          options={IRAN_PROVINCES.map((p) => ({ value: p.name, label: p.name }))}
        />
      </div>
      <div>
        <label className={label}>شهرستان</label>
        {province ? (
          <SelectWithOther
            key={province.id}
            value={value.county}
            onChange={(c) => onChange({ ...value, county: c, locality: '' })}
            options={[{ value: '', label: '— انتخاب کنید —' }, ...province.counties.map((c) => ({ value: c, label: c }))]}
          />
        ) : (
          <input className={field} value={value.county} onChange={(e) => onChange({ ...value, county: e.target.value })} placeholder="نام شهرستان" />
        )}
      </div>
      <div>
        <label className={label}>شهر یا روستا</label>
        {entry ? (
          <>
            <SelectWithOther
              key={value.county}
              value={value.locality}
              onChange={(l) => onChange({ ...value, locality: l })}
              options={[
                { value: '', label: '— انتخاب کنید —' },
                ...entry.c.map((n) => ({ value: n, label: `${n} (شهر)` })),
                ...entry.v.map((n) => ({ value: n, label: `${n} (روستا)` })),
              ]}
            />
            <p className="text-[11px] text-slate-500 mt-1">
              {entry.c.length.toLocaleString('fa-IR')} شهر و {entry.v.length.toLocaleString('fa-IR')} روستا؛ اگر نبود «دیگر» را بزنید
            </p>
          </>
        ) : (
          <input
            className={field}
            value={value.locality}
            onChange={(e) => onChange({ ...value, locality: e.target.value })}
            placeholder={value.county ? 'نام شهر یا روستا' : 'ابتدا شهرستان را انتخاب کنید'}
            disabled={!value.county}
          />
        )}
      </div>
    </div>
  );
};
