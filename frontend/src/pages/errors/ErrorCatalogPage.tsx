import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadCatalog, type CatalogEntry } from '../../api/errorCatalog';
import SiteHeader from '../../components/SiteHeader';
import { useI18n } from '../../i18n/I18nContext';
import EmptyState from '../../ui/EmptyState';
import ErrorState from '../../ui/ErrorState';
import LoadingState from '../../ui/LoadingState';
import PageHeader from '../../ui/PageHeader';

function guidance(status: number, english: boolean): string {
  if (status === 429 || status === 423) {
    return english
      ? 'Wait the indicated time and try again. Repeating the action sooner will not help.'
      : 'Espere el tiempo indicado e intente de nuevo. Repetir la acción antes no ayudará.';
  }
  if (status === 401) {
    return english
      ? 'Sign in again and repeat the action.'
      : 'Vuelva a iniciar sesión y repita la acción.';
  }
  if (status === 403) {
    return english
      ? 'Check that you are using the right account. If you believe this is a mistake, contact support.'
      : 'Verifique que usa la cuenta correcta. Si considera que es un error, contacte a soporte.';
  }
  if (status === 404) {
    return english
      ? 'Check the address or go back and choose the item again.'
      : 'Revise la dirección o vuelva atrás y elija el elemento otra vez.';
  }
  if (status >= 500) {
    return english
      ? 'This is not caused by your data. Try again in a few minutes and contact support if it continues.'
      : 'No se debe a sus datos. Intente de nuevo en unos minutos y contacte a soporte si continúa.';
  }
  return english
    ? 'Review the information you sent, correct what the message points out and try again.'
    : 'Revise la información enviada, corrija lo que indica el mensaje e intente de nuevo.';
}

function useCatalog() {
  const [entries, setEntries] = useState<CatalogEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    loadCatalog()
      .then((catalog) => {
        if (active) setEntries(catalog);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return { entries, failed };
}

export function ErrorIndexPage() {
  const { locale, pick } = useI18n();
  const { entries, failed } = useCatalog();
  const english = locale === 'en';

  return (
    <div className="pp app-shell">
      <SiteHeader />
      <main className="detail">
        <PageHeader
          eyebrow={pick('Referencia', 'Reference')}
          title={pick('Errores de la plataforma', 'Platform errors')}
          intro={pick(
            'Cada error que devuelve Peak Paz tiene una dirección propia con su significado y la forma de resolverlo.',
            'Every error returned by Peak Paz has its own address with its meaning and how to resolve it.',
          )}
        />
        {failed && (
          <ErrorState
            message={pick(
              'No pudimos cargar el catálogo de errores.',
              'We could not load the error catalog.',
            )}
          />
        )}
        {!entries && !failed && <LoadingState />}
        {entries && (
          <ul className="error-catalog-list">
            {entries.map((entry) => (
              <li key={entry.slug} className="card error-catalog-item">
                <span className="badge badge-muted">{entry.status}</span>
                <Link to={`/errores/${entry.slug}`}>
                  {english ? entry.title.en : entry.title.es}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

export default function ErrorDetailPage() {
  const { slug = '' } = useParams();
  const { locale, pick } = useI18n();
  const { entries, failed } = useCatalog();
  const english = locale === 'en';
  const entry = entries?.find((item) => item.slug === slug) ?? null;

  return (
    <div className="pp app-shell">
      <SiteHeader />
      <main className="detail">
        {failed && (
          <ErrorState
            message={pick(
              'No pudimos cargar el catálogo de errores.',
              'We could not load the error catalog.',
            )}
          />
        )}
        {!entries && !failed && <LoadingState />}
        {entries && !entry && (
          <EmptyState title={pick('Error no encontrado', 'Error not found')}>
            {pick(
              'No existe un error con ese identificador. Revise el catálogo completo.',
              'There is no error with that identifier. Check the full catalog.',
            )}
          </EmptyState>
        )}
        {entry && (
          <>
            <PageHeader
              eyebrow={`HTTP ${entry.status}`}
              title={english ? entry.title.en : entry.title.es}
            />
            <section className="card error-catalog-section">
              <h2 className="h3">{pick('Qué significa', 'What it means')}</h2>
              <p>{english ? entry.explanation.en : entry.explanation.es}</p>
              <h2 className="h3">{pick('Qué hacer', 'What to do')}</h2>
              <p>{guidance(entry.status, english)}</p>
              <p className="small muted">
                {pick('Identificador', 'Identifier')}: <code>{entry.slug}</code>
              </p>
            </section>
          </>
        )}
        <p>
          <Link to="/errores">
            {pick('Ver todos los errores', 'See all errors')}
          </Link>
        </p>
      </main>
    </div>
  );
}
