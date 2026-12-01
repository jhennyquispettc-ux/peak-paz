import type {
  Difficulty,
  Itinerary,
  Position,
  RouteDetail,
  WeatherForecast,
} from '../api/types';
import { formatDate, formatDays, formatMinutes, formatPrice, weatherLabel, weatherSource } from '../format';

export interface RoutePdfOptions {
  route: RouteDetail;
  itinerary: Itinerary | null;
  weather: WeatherForecast | null;
  locale: 'es' | 'en';
  dateLocale: string;
  url: string;
}

const C = {
  guindo: '#A3284B',
  sol: '#FCA311',
  cafe900: '#24160D',
  cafe600: '#6B4429',
  cafe200: '#E8D3B9',
  cafe50: '#FBF4EA',
  white: '#FFFFFF',
};

const PAGE_W = 210;
const PAGE_H = 297;
const M = 16;
const W = PAGE_W - 2 * M;
const BOTTOM = PAGE_H - 20;
const LEGEND_H = 4;
const MARKER_R = 2.2;

const DIFFICULTY: Record<Difficulty, [string, string]> = {
  EASY: ['Fácil', 'Easy'],
  MODERATE: ['Moderado', 'Moderate'],
  HARD: ['Difícil', 'Hard'],
};

// Las fuentes estándar del PDF solo entienden Latin-1: limpiamos lo demás.
function clean(text: string | null | undefined): string {
  return (text ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\n\u0020-\u00FF]/g, '');
}

function haversineKm(a: Position, b: Position): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLng = (b[0] - a[0]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function downsample<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const step = (items.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => items[Math.round(i * step)]);
}

export async function downloadRoutePdf(options: RoutePdfOptions): Promise<void> {
  const { route, itinerary, weather, locale, dateLocale, url } = options;
  const en = locale === 'en';
  const pick = (es: string, enText: string) => clean(en ? enText : es);

  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = M;

  const newPage = () => {
    doc.addPage();
    y = M;
  };
  const ensure = (height: number) => {
    if (y + height > BOTTOM) newPage();
  };

  const heading = (text: string, contentHeight = 6) => {
    ensure(12 + contentHeight);
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(C.guindo);
    doc.text(clean(text), M, y);
    doc.setFillColor(C.sol);
    doc.rect(M, y + 1.8, 14, 0.9, 'F');
    y += 8;
  };

  const paragraph = (
    text: string,
    size = 10,
    color = C.cafe900,
    style: 'normal' | 'bold' = 'normal',
    x = M,
    width = W,
  ) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
    doc.setTextColor(color);
    const lineHeight = size * 0.5;
    const lines = doc.splitTextToSize(clean(text), width) as string[];
    for (const line of lines) {
      ensure(lineHeight);
      doc.text(line, x, y);
      y += lineHeight;
    }
  };

  // ---------- Cabecera ----------
  const name = clean(en ? route.nameEn : route.nameEs);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  const titleLines = (doc.splitTextToSize(name, W) as string[]).slice(0, 2);
  const bandHeight = 26 + titleLines.length * 9;
  doc.setFillColor(C.guindo);
  doc.rect(0, 0, PAGE_W, bandHeight, 'F');
  doc.setFillColor(C.sol);
  doc.rect(0, bandHeight, PAGE_W, 1.6, 'F');

  doc.setFontSize(10);
  doc.setTextColor(C.sol);
  doc.text('PEAK PAZ', M, 13);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(C.cafe200);
  doc.text(pick('Ficha de ruta · La Paz, Bolivia', 'Trail sheet · La Paz, Bolivia'), PAGE_W - M, 13, {
    align: 'right',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(C.white);
  titleLines.forEach((line, i) => doc.text(line, M, 26 + i * 9));

  y = bandHeight + 10;

  // ---------- Etiquetas ----------
  const difficulty = DIFFICULTY[route.difficulty][en ? 1 : 0];
  paragraph(
    `${pick('Dificultad', 'Difficulty')}: ${difficulty}   ·   ${formatDays(route.days, locale)}   ·   ${pick('Con guía', 'With guide')}`,
    10,
    C.cafe600,
    'bold',
  );
  y += 4;

  // ---------- Estadísticas ----------
  const stats: [string, string][] = [
    [`${route.distanceKm} km`, pick('Distancia', 'Distance')],
    [formatDays(route.days, locale), pick('Duración', 'Duration')],
    [`+${route.elevationGainM} m`, pick('Ascenso', 'Ascent')],
    [`-${route.elevationLossM} m`, pick('Descenso', 'Descent')],
    [`${route.maxAltitudeM} m`, pick('Altura máxima', 'Max altitude')],
  ];
  const gap = 3;
  const boxW = (W - gap * (stats.length - 1)) / stats.length;
  stats.forEach(([value, label], i) => {
    const x = M + i * (boxW + gap);
    doc.setFillColor(C.cafe50);
    doc.setDrawColor(C.cafe200);
    doc.roundedRect(x, y, boxW, 16, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(C.cafe900);
    doc.text(clean(value), x + boxW / 2, y + 7, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(C.cafe600);
    doc.text(clean(label), x + boxW / 2, y + 12.5, { align: 'center' });
  });
  y += 22;

  const prices = [
    `${pick('Tour particular', 'Private tour')} (${pick('hasta', 'up to')} ${route.privateMaxPeople} ${pick('personas', 'people')}): ${formatPrice(route.privatePrice)}`,
  ];
  if (route.groupMinPrice > 0) {
    prices.push(`${pick('Salida grupal desde', 'Group departure from')}: ${formatPrice(route.groupMinPrice)}`);
  }
  paragraph(prices.join('   ·   '), 9, C.cafe600);

  // ---------- Descripción ----------
  heading(pick('Sobre la ruta', 'About this trail'));
  paragraph(en ? route.descriptionEn : route.descriptionEs);
  y += 3;
  paragraph(pick('Cómo llegar', 'How to get there'), 10, C.cafe600, 'bold');
  paragraph(en ? route.howToGetThereEn : route.howToGetThereEs);
  const season = en ? route.bestSeasonEn : route.bestSeasonEs;
  if (season) {
    y += 3;
    paragraph(pick('Mejor época', 'Best season'), 10, C.cafe600, 'bold');
    paragraph(season);
  }

  // ---------- Mapa y perfil de elevación ----------
  const track = route.track?.coordinates ?? [];
  if (track.length >= 2) {
    const mapH = 64;
    heading(pick('Recorrido', 'Route overview'), mapH + 4);
    ensure(mapH + 4);
    doc.setFillColor(C.cafe50);
    doc.setDrawColor(C.cafe200);
    doc.roundedRect(M, y, W, mapH, 2, 2, 'FD');

    const points = downsample(track, 500);
    const lngs = points.map((p) => p[0]);
    const lats = points.map((p) => p[1]);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
    const spanX = Math.max((maxLng - minLng) * k, 1e-9);
    const spanY = Math.max(maxLat - minLat, 1e-9);
    const pad = 8;
    const scale = Math.min(
      (W - 2 * pad) / spanX,
      (mapH - LEGEND_H - 2 * pad) / spanY,
    );
    const offX = M + (W - spanX * scale) / 2;
    const offY = y + (mapH - LEGEND_H - spanY * scale) / 2;
    const px = (lng: number) => offX + (lng - minLng) * k * scale;
    const py = (lat: number) => offY + (maxLat - lat) * scale;

    doc.setDrawColor(C.guindo);
    doc.setLineWidth(0.8);
    for (let i = 1; i < points.length; i += 1) {
      doc.line(px(points[i - 1][0]), py(points[i - 1][1]), px(points[i][0]), py(points[i][1]));
    }
    doc.setLineWidth(0.2);

    const start = { x: px(points[0][0]), y: py(points[0][1]) };
    const last = points[points.length - 1];
    const end = { x: px(last[0]), y: py(last[1]) };
    const near = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.hypot(a.x - b.x, a.y - b.y) < MARKER_R * 2;

    const markers: { x: number; y: number; orders: number[] }[] = [];
    route.pointsOfInterest
      .filter((poi) => poi.isItineraryStop && poi.stageOrder !== null)
      .sort((a, b) => (a.stageOrder ?? 0) - (b.stageOrder ?? 0))
      .forEach((poi) => {
        const point = { x: px(poi.longitude), y: py(poi.latitude) };
        const order = poi.stageOrder ?? 0;
        const existing = markers.find((marker) => near(marker, point));
        if (existing) existing.orders.push(order);
        else markers.push({ ...point, orders: [order] });
      });
    if (!markers.some((marker) => near(marker, start))) markers.push({ ...start, orders: [] });
    if (!markers.some((marker) => near(marker, end))) markers.push({ ...end, orders: [] });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    markers.forEach((marker) => {
      const isStart = near(marker, start);
      const isEnd = near(marker, end);
      const label = marker.orders.join(', ');
      const half = Math.max(MARKER_R, doc.getTextWidth(label) / 2 + 1.2);
      doc.setDrawColor(isStart || isEnd ? C.cafe900 : C.guindo);
      doc.setFillColor(isStart ? C.sol : isEnd ? C.cafe900 : C.white);
      doc.roundedRect(
        marker.x - half,
        marker.y - MARKER_R,
        half * 2,
        MARKER_R * 2,
        MARKER_R,
        MARKER_R,
        'FD',
      );
      if (!label) return;
      doc.setTextColor(isStart ? C.cafe900 : isEnd ? C.white : C.guindo);
      doc.text(label, marker.x, marker.y + 0.8, { align: 'center' });
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(C.cafe600);
    doc.text(
      pick(
        near(start, end)
          ? 'Amarillo: inicio y final · Números: paradas del itinerario · Esquema sin escala de calles'
          : 'Amarillo: inicio · Negro: final · Números: paradas del itinerario · Esquema sin escala de calles',
        near(start, end)
          ? 'Yellow: start and end · Numbers: itinerary stops · Schematic, not a street map'
          : 'Yellow: start · Black: end · Numbers: itinerary stops · Schematic, not a street map',
      ),
      M + 3,
      y + mapH - 2.5,
    );
    y += mapH + 6;

    // Perfil de elevación
    const withAlt = track.filter((p) => typeof p[2] === 'number') as [number, number, number][];
    if (withAlt.length >= 2) {
      let acc = 0;
      const profile = withAlt.map((p, i) => {
        if (i > 0) acc += haversineKm(withAlt[i - 1], p);
        return { d: acc, alt: p[2] };
      });
      const factor = acc > 0 && route.distanceKm > 0 ? route.distanceKm / acc : 1;
      const sampled = downsample(profile, 160).map((p) => ({ ...p, d: p.d * factor }));
      const totalKm = sampled[sampled.length - 1].d || 1;
      const alts = sampled.map((p) => p.alt);
      const minAlt = Math.min(...alts);
      const maxAlt = Math.max(...alts);
      const range = Math.max(maxAlt - minAlt, 1);
      const lo = minAlt - range * 0.08;
      const hi = maxAlt + range * 0.08;

      const boxH = 40;
      ensure(boxH + 8);
      paragraph(
        pick('Perfil de elevación aproximado', 'Approximate elevation profile'),
        10,
        C.cafe600,
        'bold',
      );
      y += 1;
      const left = M + 16;
      const right = M + W - 3;
      const top = y + 3;
      const base = y + boxH - 9;
      const gx = (d: number) => left + (d / totalKm) * (right - left);
      const gy = (alt: number) => base - ((alt - lo) / (hi - lo)) * (base - top);

      doc.setDrawColor(C.cafe200);
      doc.setLineWidth(0.2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(C.cafe600);
      [minAlt, (minAlt + maxAlt) / 2, maxAlt].forEach((alt) => {
        const gridY = gy(alt);
        doc.line(left, gridY, right, gridY);
        doc.text(`${Math.round(alt)} m`, left - 2, gridY + 1, { align: 'right' });
      });

      const rel: number[][] = [[0, gy(sampled[0].alt) - base]];
      for (let i = 1; i < sampled.length; i += 1) {
        rel.push([gx(sampled[i].d) - gx(sampled[i - 1].d), gy(sampled[i].alt) - gy(sampled[i - 1].alt)]);
      }
      rel.push([0, base - gy(sampled[sampled.length - 1].alt)]);
      doc.setFillColor(C.cafe200);
      doc.lines(rel, left, base, [1, 1], 'F', true);

      doc.setDrawColor(C.guindo);
      doc.setLineWidth(0.7);
      for (let i = 1; i < sampled.length; i += 1) {
        doc.line(gx(sampled[i - 1].d), gy(sampled[i - 1].alt), gx(sampled[i].d), gy(sampled[i].alt));
      }
      doc.setLineWidth(0.2);

      doc.setDrawColor(C.cafe600);
      doc.line(left, base, right, base);
      doc.setFontSize(7);
      doc.setTextColor(C.cafe600);
      doc.text('0 km', left, base + 4);
      doc.text(`${(totalKm / 2).toFixed(1)} km`, (left + right) / 2, base + 4, { align: 'center' });
      doc.text(`${totalKm.toFixed(1)} km`, right, base + 4, { align: 'right' });
      y += boxH + 2;
    }
  }

  // ---------- Itinerario ----------
  if (itinerary && itinerary.stops.length > 0) {
    heading(
      `${pick('Itinerario por etapas', 'Stage itinerary')}  (${pick('salida', 'start')} ${itinerary.startTime})`,
      23,
    );
    const cols = [
      { label: '#', w: 8 },
      { label: pick('Hora', 'Time'), w: 16 },
      { label: pick('Parada', 'Stop'), w: 70 },
      { label: pick('Día', 'Day'), w: 12 },
      { label: pick('Detalle', 'Details'), w: 72 },
    ];
    const header = () => {
      ensure(16);
      doc.setFillColor(C.guindo);
      doc.rect(M, y, W, 7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(C.white);
      let x = M;
      cols.forEach((col) => {
        doc.text(col.label, x + 2, y + 4.8);
        x += col.w;
      });
      y += 7;
    };
    header();
    itinerary.stops.forEach((stop, index) => {
      const detail = [
        stop.minutesFromPrevious > 0
          ? `${formatMinutes(stop.minutesFromPrevious)} ${pick('desde la parada anterior', 'from the previous stop')}`
          : '',
        stop.isOvernight ? pick('Noche de campamento', 'Camp night') : '',
      ]
        .filter(Boolean)
        .join(' · ');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const nameLines = doc.splitTextToSize(clean(en ? stop.nameEn : stop.nameEs), cols[2].w - 4) as string[];
      const detailLines = doc.splitTextToSize(clean(detail), cols[4].w - 4) as string[];
      const rowH = Math.max(nameLines.length, detailLines.length, 1) * 4.4 + 3;
      if (y + rowH > BOTTOM) {
        newPage();
        header();
      }
      if (index % 2 === 0) {
        doc.setFillColor(C.cafe50);
        doc.rect(M, y, W, rowH, 'F');
      }
      doc.setTextColor(C.cafe900);
      let x = M;
      doc.setFont('helvetica', 'bold');
      doc.text(String(stop.stageOrder), x + 2, y + 4.6);
      x += cols[0].w;
      doc.text(stop.arrivalTime, x + 2, y + 4.6);
      x += cols[1].w;
      doc.text(nameLines, x + 2, y + 4.6);
      x += cols[2].w;
      doc.setFont('helvetica', 'normal');
      doc.text(String(stop.dayNumber), x + 2, y + 4.6);
      x += cols[3].w;
      doc.setTextColor(C.cafe600);
      doc.text(detailLines, x + 2, y + 4.6);
      y += rowH;
    });
    y += 4;
    itinerary.days.forEach((day) => {
      paragraph(
        `${pick('Día', 'Day')} ${day.dayNumber}: ${day.startTime} - ${day.endTime}  ·  ${formatMinutes(day.walkingMinutes)} ${pick('caminando', 'walking')}`,
        8.5,
        C.cafe600,
      );
    });
  }

  // ---------- Clima ----------
  if (weather && weather.days.length > 0) {
    heading(pick('Clima en el punto de inicio', 'Weather at the trailhead'));
    weather.days.forEach((day, index) => {
      ensure(7);
      if (index % 2 === 0) {
        doc.setFillColor(C.cafe50);
        doc.rect(M, y - 1, W, 6.4, 'F');
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(C.cafe900);
      doc.text(clean(formatDate(day.date, dateLocale)), M + 2, y + 3.4);
      doc.setFont('helvetica', 'normal');
      doc.text(clean(weatherLabel(day.weatherCode, locale)), M + 40, y + 3.4);
      doc.text(
        `${Math.round(day.temperatureMinC)}° / ${Math.round(day.temperatureMaxC)}° C`,
        M + 100,
        y + 3.4,
      );
      if (day.precipitationProbability !== null) {
        doc.text(
          `${pick('Lluvia', 'Rain')} ${Math.round(day.precipitationProbability)}%`,
          M + W - 2,
          y + 3.4,
          { align: 'right' },
        );
      }
      y += 6.4;
    });
    y += 3;
    paragraph(
      pick(
        `El pronóstico puede cambiar: revísalo otra vez antes de salir. Datos adaptados de ${weatherSource(weather.source)}.`,
        `The forecast can change: check it again before you leave. Data adapted from ${weatherSource(weather.source)}.`,
      ),
      8,
      C.cafe600,
    );
  }

  // ---------- Equipo ----------
  if (route.gearRecommendations.length > 0) {
    heading(pick('Qué llevar', 'What to bring'));
    const gear = [...route.gearRecommendations].sort(
      (a, b) => Number(b.isRequired) - Number(a.isRequired),
    );
    gear.forEach((item) => {
      const text = clean(en ? item.descriptionEn : item.descriptionEs);
      const label = item.isRequired ? `${text}  [${pick('Obligatorio', 'Required')}]` : text;
      doc.setFont('helvetica', item.isRequired ? 'bold' : 'normal');
      doc.setFontSize(9.5);
      const lines = doc.splitTextToSize(label, W - 6) as string[];
      ensure(lines.length * 4.8 + 1);
      doc.setFillColor(item.isRequired ? C.guindo : C.sol);
      doc.circle(M + 1.4, y - 1.2, 0.9, 'F');
      doc.setTextColor(C.cafe900);
      doc.text(lines, M + 5, y);
      y += lines.length * 4.8 + 0.8;
    });
  }

  // ---------- Emergencias ----------
  heading(pick('Emergencias', 'Emergencies'), 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const emergencyLines = doc.splitTextToSize(clean(route.emergencyContacts), W - 10) as string[];
  const emergencyH = emergencyLines.length * 5 + 6;
  ensure(emergencyH + 2);
  doc.setFillColor(C.cafe50);
  doc.rect(M, y - 1, W, emergencyH, 'F');
  doc.setFillColor(C.guindo);
  doc.rect(M, y - 1, 1.8, emergencyH, 'F');
  doc.setTextColor(C.cafe900);
  doc.text(emergencyLines, M + 6, y + 4);
  y += emergencyH + 4;

  paragraph(
    pick(
      'Esta ficha es informativa. Las condiciones de la montaña cambian: sigue siempre las indicaciones de tu guía.',
      'This sheet is for information only. Mountain conditions change: always follow your guide’s instructions.',
    ),
    8,
    C.cafe600,
  );

  // ---------- Pie de página ----------
  const pages = doc.getNumberOfPages();
  const today = new Date().toLocaleDateString(dateLocale);
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(C.cafe200);
    doc.line(M, PAGE_H - 14, PAGE_W - M, PAGE_H - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(C.cafe600);
    doc.text(clean(`Peak Paz · ${pick('generado el', 'generated on')} ${today}`), M, PAGE_H - 9);
    doc.text(clean(url), PAGE_W / 2, PAGE_H - 9, { align: 'center', maxWidth: 100 });
    doc.text(`${pick('Página', 'Page')} ${i} / ${pages}`, PAGE_W - M, PAGE_H - 9, { align: 'right' });
  }

  doc.save(`peak-paz-${route.slug}.pdf`);
}
