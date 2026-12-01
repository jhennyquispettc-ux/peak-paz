import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { RoutePhoto } from '../api/types';
import { useI18n } from '../i18n/I18nContext';
import RouteIllustration from './RouteIllustration';

const VISIBLE = 5;

function sourcePage(url: string): string | null {
  try {
    const { hostname, pathname } = new URL(url);
    if (!hostname.endsWith('.wikimedia.org')) return null;
    const parts = pathname.split('/');
    const thumb = parts.indexOf('thumb');
    const file = thumb >= 0 ? parts[thumb + 3] : parts.at(-1);
    return file ? `https://commons.wikimedia.org/wiki/File:${file}` : null;
  } catch {
    return null;
  }
}

function licensePage(credit: string): string | null {
  const match = credit.match(/CC (BY(?:-SA)?) (\d\.\d)$/);
  return match
    ? `https://creativecommons.org/licenses/${match[1].toLowerCase()}/${match[2]}/deed.es`
    : null;
}

export default function RouteGallery({
  photos,
  name,
}: {
  photos: RoutePhoto[];
  name: string;
}) {
  const { pick } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const [index, setIndex] = useState<number | null>(null);
  const list = [...photos]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .filter((photo) => !failed.includes(photo.id));
  const shown = list.slice(0, VISIBLE);
  const current = index === null ? null : list[index % list.length];
  const open = current !== null && current !== undefined;

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const alt = (position: number) =>
    pick(`Foto ${position + 1} de ${name}`, `Photo ${position + 1} of ${name}`);
  const move = (step: number) =>
    setIndex((value) =>
      value === null ? null : (value + step + list.length) % list.length,
    );
  const drop = (id: string) =>
    setFailed((ids) => (ids.includes(id) ? ids : [...ids, id]));

  if (list.length === 0) {
    return (
      <div className="gallery-empty">
        <RouteIllustration />
        <p className="small">
          {pick(
            'Todavía no hay fotos de esta ruta',
            'There are no photos of this trail yet',
          )}
        </p>
      </div>
    );
  }

  const source = current && sourcePage(current.url);
  const license = current?.credit ? licensePage(current.credit) : null;

  return (
    <>
      <div className="gallery" data-count={shown.length}>
        {shown.map((photo, position) => (
          <button
            key={photo.id}
            type="button"
            className="gallery-item"
            onClick={() => setIndex(position)}
            aria-label={pick(
              `Ampliar ${alt(position)}`,
              `Enlarge ${alt(position)}`,
            )}
          >
            <img
              src={photo.url}
              alt={alt(position)}
              loading={position === 0 ? 'eager' : 'lazy'}
              onError={() => drop(photo.id)}
            />
            {position === 0 && (
              <span className="gallery-count small">
                <Images aria-hidden="true" />
                {pick(`Ver ${list.length} fotos`, `See ${list.length} photos`)}
              </span>
            )}
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="lightbox"
        aria-label={pick(`Fotos de ${name}`, `Photos of ${name}`)}
        onClose={() => setIndex(null)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft') move(-1);
          if (event.key === 'ArrowRight') move(1);
        }}
      >
        {current && index !== null && (
          <>
            <img
              src={current.url}
              alt={alt(index)}
              onError={() => drop(current.id)}
            />
            <div className="lightbox-bar">
              <button
                type="button"
                className="icon-btn"
                onClick={() => move(-1)}
                aria-label={pick('Foto anterior', 'Previous photo')}
              >
                <ChevronLeft aria-hidden="true" />
              </button>
              <p className="small">
                {(index % list.length) + 1} / {list.length}
                {current.credit && (
                  <>
                    {' · '}
                    {pick('Foto', 'Photo')}:{' '}
                    {source ? (
                      <a href={source} target="_blank" rel="noreferrer">
                        {current.credit}
                      </a>
                    ) : (
                      current.credit
                    )}
                    {license && (
                      <>
                        {' · '}
                        <a href={license} target="_blank" rel="noreferrer">
                          {pick('Licencia', 'License')}
                        </a>
                      </>
                    )}
                  </>
                )}
              </p>
              <button
                type="button"
                className="icon-btn"
                onClick={() => move(1)}
                aria-label={pick('Foto siguiente', 'Next photo')}
              >
                <ChevronRight aria-hidden="true" />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setIndex(null)}
                aria-label={pick('Cerrar', 'Close')}
              >
                <X aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
