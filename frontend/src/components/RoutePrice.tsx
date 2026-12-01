import type { RouteDetail } from '../api/types';
import { formatPrice } from '../format';
import { useI18n } from '../i18n/I18nContext';

export default function RoutePrice({ route }: { route: RouteDetail }) {
  const { pick } = useI18n();
  return (
    <dl className="price-list">
      <div>
        <dt className="small muted">
          {pick('Tour particular', 'Private tour')}
          <span className="caption">
            {pick(
              `Precio total, hasta ${route.privateMaxPeople} personas`,
              `Total price, up to ${route.privateMaxPeople} people`,
            )}
          </span>
        </dt>
        <dd className="h3">{formatPrice(route.privatePrice)}</dd>
      </div>
      {route.groupMinPrice > 0 && (
        <div>
          <dt className="small muted">
            {pick('Salida grupal', 'Group departure')}
            <span className="caption">
              {pick('Desde, por persona', 'From, per person')}
            </span>
          </dt>
          <dd className="h3">{formatPrice(route.groupMinPrice)}</dd>
        </div>
      )}
    </dl>
  );
}
