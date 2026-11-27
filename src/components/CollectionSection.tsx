import { useState } from 'react';
import {
  FURNITURE_CATALOG,
  type FurnitureCategory,
  type FurnitureId,
} from '../engines/catalog';
import {
  computeMaterialMultiplier,
  type FabricFinishId,
  type WoodFinishId,
} from '../engines/materials';
import { computeUnitPriceVnd, formatCurrency, type CurrencyCode } from '../engines/pricing';
import type { Language, Translations } from '../i18n/translations';
import { FurnitureThumbnailSvg } from './FurnitureCadSvg';
import { CheckIcon, GridIcon, PlusIcon } from './Icons';

interface CollectionSectionProps {
  t: Translations;
  lang: Language;
  currency: CurrencyCode;
  woodId: WoodFinishId;
  fabricId: FabricFinishId;
  onPlaceOnPlan: (id: FurnitureId) => void;
  onAddToBom: (id: FurnitureId) => void;
}

const CATEGORIES: readonly ('all' | FurnitureCategory)[] = [
  'all',
  'living',
  'dining',
  'bedroom',
  'storage',
  'lighting',
  'textile',
  'study',
] as const;

export function CollectionSection({
  t,
  lang,
  currency,
  woodId,
  fabricId,
  onPlaceOnPlan,
  onAddToBom,
}: CollectionSectionProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | FurnitureCategory>('all');
  const [recentAddedId, setRecentAddedId] = useState<FurnitureId | null>(null);

  const visibleItems =
    activeCategory === 'all'
      ? FURNITURE_CATALOG
      : FURNITURE_CATALOG.filter((item) => item.category === activeCategory);

  const handleAddClick = (id: FurnitureId) => {
    onAddToBom(id);
    setRecentAddedId(id);
    window.setTimeout(() => {
      setRecentAddedId((cur) => (cur === id ? null : cur));
    }, 1500);
  };

  return (
    <section
      id="collection"
      className="no-print border-b py-16 sm:py-20"
      style={{ borderColor: 'var(--border)' }}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="font-mono-tech text-[11px] font-medium tracking-[0.2em] uppercase text-[var(--walnut)]">
              {t.collection.eyebrow}
            </p>
            <h2 className="font-display mt-2 text-3xl font-medium sm:text-4xl lg:text-[42px]">
              {t.collection.title}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
              {t.collection.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              const label = cat === 'all' ? t.collection.allCategory : t.collection.categories[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className="rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--btn-primary-bg)',
                          borderColor: 'var(--btn-primary-bg)',
                          color: 'var(--btn-primary-ink)',
                        }
                      : {
                          backgroundColor: 'var(--surface)',
                          borderColor: 'var(--border)',
                          color: 'var(--ink-muted)',
                        }
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {visibleItems.map((item) => {
            const unitPriceVnd = computeUnitPriceVnd(item.id, woodId, fabricId);
            const multiplier = computeMaterialMultiplier(woodId, fabricId, item.materialProfile);
            const isAdded = recentAddedId === item.id;

            return (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border p-4 transition-all hover:border-[var(--walnut)]"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div>
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-mono-tech text-[var(--ink-faint)]">{item.sku}</span>
                    <span
                      className="font-mono-tech rounded-full px-2 py-0.5"
                      style={{ backgroundColor: 'var(--walnut-soft)', color: 'var(--walnut)' }}
                    >
                      {multiplier.toFixed(2)}×
                    </span>
                  </div>

                  {/* Live-tinted Top-Down CAD Blueprint Preview */}
                  <div
                    className="mt-3 flex h-32 items-center justify-center rounded-xl border p-3"
                    style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
                  >
                    <FurnitureThumbnailSvg
                      catalogId={item.id}
                      woodId={woodId}
                      fabricId={fabricId}
                      className="h-full w-full"
                    />
                  </div>

                  <h3 className="mt-3.5 text-sm font-semibold leading-snug">
                    {lang === 'vi' ? item.nameVi : item.nameEn}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                    {lang === 'vi' ? item.craftNoteVi : item.craftNoteEn}
                  </p>
                  <p className="font-mono-tech mt-2 text-[11px] text-[var(--ink-faint)]">
                    {t.collection.dimensionsPrefix}: {item.widthM.toFixed(2)} × {item.depthM.toFixed(2)} ×{' '}
                    {item.heightM.toFixed(2)} m
                  </p>
                </div>

                <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--border)' }}>
                  <p className="font-mono-tech text-sm font-semibold text-[var(--ink)]">
                    {formatCurrency(unitPriceVnd, currency, lang)}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => onPlaceOnPlan(item.id)}
                      className="inline-flex items-center justify-center gap-1 rounded-full border px-2 py-1.5 text-[11px] font-medium transition-colors hover:border-[var(--walnut)] hover:text-[var(--walnut)]"
                      style={{ backgroundColor: 'var(--bg)' }}
                    >
                      <GridIcon className="h-3 w-3 shrink-0" />
                      <span className="truncate">{t.collection.placeOnPlan}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddClick(item.id)}
                      className="inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold transition-opacity hover:opacity-90"
                      style={
                        isAdded
                          ? { backgroundColor: 'var(--sage)', color: '#fffdf9' }
                          : { backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-ink)' }
                      }
                    >
                      {isAdded ? (
                        <CheckIcon className="h-3 w-3 shrink-0" />
                      ) : (
                        <PlusIcon className="h-3 w-3 shrink-0" />
                      )}
                      <span className="truncate">
                        {isAdded ? t.collection.addedNotice : t.collection.addToBom}
                      </span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
