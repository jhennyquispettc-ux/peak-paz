import {
  Difficulty,
  GearCategory,
  PointOfInterestType,
} from '../../modules/routes/domain/routes.enums.js';
import type { Position } from '../../modules/routes/domain/line-string.js';
import {
  CHORO_PHOTOS,
  TAKESI_PHOTOS,
  type DemoPhoto,
} from './demo-route-photos.js';
import {
  MUELA_TRACK,
  ANIMAS_LARGO_TRACK,
  ANIMAS_TRACK,
} from './demo-route-gpx-tracks.js';
import { CHORO_TRACK, TAKESI_TRACK } from './demo-route-tracks.js';

interface DemoStop {
  name: string;
  nameEn?: string;
  type: PointOfInterestType;
  lat: number;
  lng: number;
  alt: number;
  day: number;
  minutes: number;
  overnight?: boolean;
}

export interface DemoRoute {
  slug: string;
  nameEs: string;
  nameEn: string;
  difficulty: Difficulty;
  days: number;
  distanceKm: number;
  gain: number;
  loss: number;
  maxAlt: number;
  window: [string, string];
  privatePrice: number;
  groupMinPrice: number;
  descriptionEs: string;
  descriptionEn?: string;
  howToGetThereEs: string;
  howToGetThereEn?: string;
  track?: Position[];
  photos?: DemoPhoto[];
  stops: DemoStop[];
}

const NOTE =
  'Datos referenciales para la demostración. Deben verificarse con el trazado GPX real.';

const TRACK_NOTE =
  'El trazado proviene de OpenStreetMap (© OpenStreetMap contributors, licencia ODbL) y la altitud de un modelo de terreno, no de una grabación GPS. Los tiempos son estimaciones.';

const TRACK_NOTE_EN =
  'Reference data for the demonstration. It must be checked against the real GPX track. The track comes from OpenStreetMap (© OpenStreetMap contributors, ODbL license) and the elevation from a terrain model, not from a GPS recording. Times are estimates.';

const gpxNote = (id: number) =>
  `El trazado proviene de una grabación GPS publicada en Wikiloc (ruta ${id}). Los tiempos son estimaciones y la altitud es la registrada por el dispositivo. Datos referenciales para la demostración.`;

const gpxNoteEn = (id: number) =>
  `The track comes from a GPS recording published on Wikiloc (trail ${id}). Times are estimates and the elevation is the one recorded by the device. Reference data for the demonstration.`;

interface StopTrack {
  coordinates: Position[];
  stops: Record<string, number>;
}

function locate<T extends StopTrack>(
  track: T,
  stop: keyof T['stops'] & string,
) {
  const [lng, lat, alt = 0] = track.coordinates[track.stops[stop]];
  return { lat, lng, alt };
}

export function routeTrack(route: DemoRoute): Position[] {
  return (
    route.track ?? route.stops.map((stop) => [stop.lng, stop.lat, stop.alt])
  );
}

export const ROUTES: DemoRoute[] = [
  {
    slug: 'choro-2-dias',
    nameEs: 'El Choro en 2 días',
    nameEn: 'El Choro in 2 days',
    difficulty: Difficulty.HARD,
    days: 2,
    distanceKm: 50.3,
    gain: 708,
    loss: 4121,
    maxAlt: 4874,
    window: ['06:00', '08:00'],
    privatePrice: 900,
    groupMinPrice: 380,
    descriptionEs: `Camino prehispánico que baja desde la cordillera hasta los Yungas, pasando del altiplano al bosque nublado. Versión exigente en dos jornadas largas, la segunda de unos 32 km. ${NOTE} ${TRACK_NOTE}`,
    descriptionEn: `A pre-Hispanic trail that descends from the mountain range to the Yungas, from the high plateau to the cloud forest. A demanding version in two long days, the second of about 32 km. ${TRACK_NOTE_EN}`,
    howToGetThereEs:
      'Transporte desde Villa Fátima hasta La Cumbre, en el camino a los Yungas.',
    howToGetThereEn:
      'Transport from Villa Fátima to La Cumbre, on the road to the Yungas.',
    track: CHORO_TRACK.coordinates,
    photos: CHORO_PHOTOS,
    stops: [
      {
        name: 'La Cumbre',
        type: PointOfInterestType.START,
        ...locate(CHORO_TRACK, 'cumbre'),
        day: 1,
        minutes: 0,
      },
      {
        name: 'Apacheta Chucura',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(CHORO_TRACK, 'apacheta'),
        day: 1,
        minutes: 65,
      },
      {
        name: 'Samaña Pampa',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(CHORO_TRACK, 'samanaPampa'),
        day: 1,
        minutes: 145,
      },
      {
        name: 'Chucura',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(CHORO_TRACK, 'chucura'),
        day: 1,
        minutes: 80,
      },
      {
        name: 'Challapampa',
        type: PointOfInterestType.CAMPSITE,
        ...locate(CHORO_TRACK, 'challapampa'),
        day: 1,
        minutes: 140,
        overnight: true,
      },
      {
        name: 'Challapampa',
        type: PointOfInterestType.CAMPSITE,
        ...locate(CHORO_TRACK, 'challapampa'),
        day: 2,
        minutes: 0,
      },
      {
        name: 'San Francisco',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(CHORO_TRACK, 'sanFrancisco'),
        day: 2,
        minutes: 295,
      },
      {
        name: 'Sandillani',
        type: PointOfInterestType.SHELTER,
        ...locate(CHORO_TRACK, 'sandillani'),
        day: 2,
        minutes: 175,
      },
      {
        name: 'Chairo',
        type: PointOfInterestType.END,
        ...locate(CHORO_TRACK, 'chairo'),
        day: 2,
        minutes: 185,
      },
    ],
  },
  {
    slug: 'choro-3-dias',
    nameEs: 'El Choro en 3 días',
    nameEn: 'El Choro in 3 days',
    difficulty: Difficulty.MODERATE,
    days: 3,
    distanceKm: 50.3,
    gain: 708,
    loss: 4121,
    maxAlt: 4874,
    window: ['06:00', '08:00'],
    privatePrice: 1100,
    groupMinPrice: 450,
    descriptionEs: `El mismo camino prehispánico del Choro, repartido en tres días para disfrutar el cambio de paisaje. La segunda jornada es la más larga, con unos 22 km. ${NOTE} ${TRACK_NOTE}`,
    descriptionEn: `The same pre-Hispanic Choro trail, spread over three days to enjoy the changing landscape. The second day is the longest, with about 22 km. ${TRACK_NOTE_EN}`,
    howToGetThereEs:
      'Transporte desde Villa Fátima hasta La Cumbre, en el camino a los Yungas.',
    howToGetThereEn:
      'Transport from Villa Fátima to La Cumbre, on the road to the Yungas.',
    track: CHORO_TRACK.coordinates,
    photos: CHORO_PHOTOS,
    stops: [
      {
        name: 'La Cumbre',
        type: PointOfInterestType.START,
        ...locate(CHORO_TRACK, 'cumbre'),
        day: 1,
        minutes: 0,
      },
      {
        name: 'Apacheta Chucura',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(CHORO_TRACK, 'apacheta'),
        day: 1,
        minutes: 65,
      },
      {
        name: 'Samaña Pampa',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(CHORO_TRACK, 'samanaPampa'),
        day: 1,
        minutes: 145,
      },
      {
        name: 'Chucura',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(CHORO_TRACK, 'chucura'),
        day: 1,
        minutes: 80,
      },
      {
        name: 'Challapampa',
        type: PointOfInterestType.CAMPSITE,
        ...locate(CHORO_TRACK, 'challapampa'),
        day: 1,
        minutes: 140,
        overnight: true,
      },
      {
        name: 'Challapampa',
        type: PointOfInterestType.CAMPSITE,
        ...locate(CHORO_TRACK, 'challapampa'),
        day: 2,
        minutes: 0,
      },
      {
        name: 'San Francisco',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(CHORO_TRACK, 'sanFrancisco'),
        day: 2,
        minutes: 295,
      },
      {
        name: 'Sandillani',
        type: PointOfInterestType.CAMPSITE,
        ...locate(CHORO_TRACK, 'sandillani'),
        day: 2,
        minutes: 175,
        overnight: true,
      },
      {
        name: 'Sandillani',
        type: PointOfInterestType.CAMPSITE,
        ...locate(CHORO_TRACK, 'sandillani'),
        day: 3,
        minutes: 0,
      },
      {
        name: 'Chairo',
        type: PointOfInterestType.END,
        ...locate(CHORO_TRACK, 'chairo'),
        day: 3,
        minutes: 185,
      },
    ],
  },
  {
    slug: 'takesi-1-dia',
    nameEs: 'Takesi en 1 día',
    nameEn: 'Takesi in 1 day',
    difficulty: Difficulty.HARD,
    days: 1,
    distanceKm: 25.2,
    gain: 558,
    loss: 2559,
    maxAlt: 4641,
    window: ['05:30', '07:00'],
    privatePrice: 550,
    groupMinPrice: 250,
    descriptionEs: `Uno de los caminos empedrados mejor conservados de Bolivia, desde la mina San Francisco hasta Chojlla, pasando por la apacheta de Takesi. Jornada larga para caminantes con experiencia en altura. ${NOTE} ${TRACK_NOTE}`,
    descriptionEn: `One of the best preserved stone-paved trails in Bolivia, from the San Francisco mine to Chojlla over the Takesi pass. A long day for hikers with high altitude experience. ${TRACK_NOTE_EN}`,
    howToGetThereEs:
      'Transporte desde La Paz hacia Choquekhota, por Palca. El trazado comienza en la mina San Francisco y el acceso hasta ese punto debe confirmarse.',
    howToGetThereEn:
      'Transport from La Paz towards Choquekhota, via Palca. The track starts at the San Francisco mine and access to that point must be confirmed.',
    track: TAKESI_TRACK.coordinates.slice(0, TAKESI_TRACK.stops.chojlla + 1),
    photos: TAKESI_PHOTOS,
    stops: [
      {
        name: 'Mina San Francisco',
        type: PointOfInterestType.START,
        ...locate(TAKESI_TRACK, 'mina'),
        day: 1,
        minutes: 0,
      },
      {
        name: 'Apacheta de Takesi',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(TAKESI_TRACK, 'apacheta'),
        day: 1,
        minutes: 95,
      },
      {
        name: 'Takesi',
        type: PointOfInterestType.SHELTER,
        ...locate(TAKESI_TRACK, 'takesi'),
        day: 1,
        minutes: 140,
      },
      {
        name: 'Kakapi',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(TAKESI_TRACK, 'kakapi'),
        day: 1,
        minutes: 200,
      },
      {
        name: 'Chojlla',
        type: PointOfInterestType.END,
        ...locate(TAKESI_TRACK, 'chojlla'),
        day: 1,
        minutes: 180,
      },
    ],
  },
  {
    slug: 'takesi-2-dias',
    nameEs: 'Takesi en 2 días',
    nameEn: 'Takesi in 2 days',
    difficulty: Difficulty.MODERATE,
    days: 2,
    distanceKm: 30.8,
    gain: 576,
    loss: 2803,
    maxAlt: 4641,
    window: ['06:00', '08:00'],
    privatePrice: 800,
    groupMinPrice: 350,
    descriptionEs: `El camino prehispánico de Takesi desde la mina San Francisco hasta Yanacachi, con noche de campamento en Takesi. El tramo entre Chojlla y Yanacachi se recorre en su mayor parte por carretera. ${NOTE} ${TRACK_NOTE}`,
    descriptionEn: `The pre-Hispanic Takesi trail from the San Francisco mine to Yanacachi, with a camp night in Takesi. The stretch between Chojlla and Yanacachi mostly follows a road. ${TRACK_NOTE_EN}`,
    howToGetThereEs:
      'Transporte desde La Paz hacia Choquekhota, por Palca. El trazado comienza en la mina San Francisco y el acceso hasta ese punto debe confirmarse.',
    howToGetThereEn:
      'Transport from La Paz towards Choquekhota, via Palca. The track starts at the San Francisco mine and access to that point must be confirmed.',
    track: TAKESI_TRACK.coordinates,
    photos: TAKESI_PHOTOS,
    stops: [
      {
        name: 'Mina San Francisco',
        type: PointOfInterestType.START,
        ...locate(TAKESI_TRACK, 'mina'),
        day: 1,
        minutes: 0,
      },
      {
        name: 'Apacheta de Takesi',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(TAKESI_TRACK, 'apacheta'),
        day: 1,
        minutes: 95,
      },
      {
        name: 'Takesi',
        type: PointOfInterestType.CAMPSITE,
        ...locate(TAKESI_TRACK, 'takesi'),
        day: 1,
        minutes: 140,
        overnight: true,
      },
      {
        name: 'Takesi',
        type: PointOfInterestType.CAMPSITE,
        ...locate(TAKESI_TRACK, 'takesi'),
        day: 2,
        minutes: 0,
      },
      {
        name: 'Kakapi',
        type: PointOfInterestType.WATER,
        ...locate(TAKESI_TRACK, 'kakapi'),
        day: 2,
        minutes: 200,
      },
      {
        name: 'Chojlla',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(TAKESI_TRACK, 'chojlla'),
        day: 2,
        minutes: 180,
      },
      {
        name: 'Yanacachi',
        type: PointOfInterestType.END,
        ...locate(TAKESI_TRACK, 'yanacachi'),
        day: 2,
        minutes: 100,
      },
    ],
  },
  {
    slug: 'valle-de-las-animas-medio-dia',
    nameEs: 'Valle de las Ánimas, fácil',
    nameEn: 'Valley of the Souls, easy',
    difficulty: Difficulty.EASY,
    days: 1,
    distanceKm: 4.6,
    gain: 245,
    loss: 267,
    maxAlt: 3986,
    window: ['07:00', '10:00'],
    privatePrice: 250,
    groupMinPrice: 120,
    descriptionEs: `Caminata corta entre torres de arcilla erosionada al sur de la ciudad. Es la modalidad más sencilla: se sube siguiendo el río y se baja por la misma zona. ${gpxNote(163538185)}`,
    descriptionEn: `A short walk among eroded clay towers south of the city. It is the easiest option: it goes up following the river and comes back down through the same area. ${gpxNoteEn(163538185)}`,
    howToGetThereEs:
      'Transporte público hasta Ovejuyo y luego a pie hasta el inicio del sendero.',
    howToGetThereEn:
      'Public transport to Ovejuyo and then on foot to the trailhead.',
    track: ANIMAS_TRACK.coordinates,
    stops: [
      {
        name: 'Inicio',
        nameEn: 'Start',
        type: PointOfInterestType.START,
        ...locate(ANIMAS_TRACK, 'start'),
        day: 1,
        minutes: 0,
      },
      {
        name: 'Punto más alto',
        nameEn: 'Highest point',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(ANIMAS_TRACK, 'top'),
        day: 1,
        minutes: 65,
      },
      {
        name: 'Fin',
        nameEn: 'End',
        type: PointOfInterestType.END,
        ...locate(ANIMAS_TRACK, 'end'),
        day: 1,
        minutes: 50,
      },
    ],
  },
  {
    slug: 'valle-de-las-animas-dificil',
    nameEs: 'Valle de las Ánimas, difícil',
    nameEn: 'Valley of the Souls, hard',
    difficulty: Difficulty.HARD,
    days: 1,
    distanceKm: 11.8,
    gain: 814,
    loss: 813,
    maxAlt: 4350,
    window: ['06:00', '08:00'],
    privatePrice: 450,
    groupMinPrice: 200,
    descriptionEs: `Circuito largo por el Valle de las Ánimas. Es la modalidad más exigente y conviene reservarle todo el día. ${gpxNote(253661575)}`,
    descriptionEn: `A long loop through the Valley of the Souls. It is the most demanding option and a full day should be set aside for it. ${gpxNoteEn(253661575)}`,
    howToGetThereEs:
      'El punto de inicio se muestra en el mapa y el acceso en transporte debe confirmarse.',
    howToGetThereEn:
      'The starting point is shown on the map and transport access must be confirmed.',
    track: ANIMAS_LARGO_TRACK.coordinates,
    stops: [
      {
        name: 'Inicio',
        nameEn: 'Start',
        type: PointOfInterestType.START,
        ...locate(ANIMAS_LARGO_TRACK, 'start'),
        day: 1,
        minutes: 0,
      },
      {
        name: 'Punto más alto',
        nameEn: 'Highest point',
        type: PointOfInterestType.VIEWPOINT,
        ...locate(ANIMAS_LARGO_TRACK, 'top'),
        day: 1,
        minutes: 195,
      },
      {
        name: 'Fin',
        nameEn: 'End',
        type: PointOfInterestType.END,
        ...locate(ANIMAS_LARGO_TRACK, 'end'),
        day: 1,
        minutes: 155,
      },
    ],
  },
  {
    slug: 'valle-de-las-animas-canon-de-palca',
    nameEs: 'Valle de las Ánimas hasta el Cañón de Palca',
    nameEn: 'Valley of the Souls to Palca Canyon',
    difficulty: Difficulty.MODERATE,
    days: 1,
    distanceKm: 16,
    gain: 600,
    loss: 900,
    maxAlt: 4100,
    window: ['06:30', '08:30'],
    privatePrice: 450,
    groupMinPrice: 200,
    descriptionEs: `Travesía de un día desde el Valle de las Ánimas hasta el cañón de Palca, entre formaciones de roca y quebradas. ${NOTE}`,
    howToGetThereEs:
      'Transporte público hasta Ovejuyo. El regreso se hace en transporte desde Palca.',
    stops: [
      {
        name: 'Ovejuyo',
        type: PointOfInterestType.START,
        lat: -16.528,
        lng: -68.04,
        alt: 3650,
        day: 1,
        minutes: 0,
      },
      {
        name: 'Valle de las Ánimas',
        type: PointOfInterestType.VIEWPOINT,
        lat: -16.515,
        lng: -68.02,
        alt: 4000,
        day: 1,
        minutes: 120,
      },
      {
        name: 'Cañón de Palca',
        type: PointOfInterestType.VIEWPOINT,
        lat: -16.555,
        lng: -67.975,
        alt: 3300,
        day: 1,
        minutes: 180,
      },
      {
        name: 'Palca',
        type: PointOfInterestType.END,
        lat: -16.56,
        lng: -67.955,
        alt: 3200,
        day: 1,
        minutes: 60,
      },
    ],
  },
  {
    slug: 'muela-del-diablo',
    nameEs: 'Muela del Diablo',
    nameEn: "Devil's Tooth",
    difficulty: Difficulty.MODERATE,
    days: 1,
    distanceKm: 12.8,
    gain: 453,
    loss: 769,
    maxAlt: 3928,
    window: ['07:00', '10:00'],
    privatePrice: 250,
    groupMinPrice: 120,
    descriptionEs: `Subida al cerro con forma de muela que domina la zona sur de La Paz, con vista a la ciudad y a la cordillera. El recorrido termina en un punto distinto del inicio. ${gpxNote(149269424)}`,
    descriptionEn: `A climb to the tooth-shaped hill above southern La Paz, with views of the city and the mountain range. The route ends at a different point from where it starts. ${gpxNoteEn(149269424)}`,
    howToGetThereEs:
      'El punto de inicio se muestra en el mapa y el acceso en transporte debe confirmarse.',
    howToGetThereEn:
      'The starting point is shown on the map and transport access must be confirmed.',
    track: MUELA_TRACK.coordinates,
    stops: [
      {
        name: 'Inicio',
        nameEn: 'Start',
        type: PointOfInterestType.START,
        ...locate(MUELA_TRACK, 'start'),
        day: 1,
        minutes: 0,
      },
      {
        name: 'Inicio de la Muela del Diablo',
        nameEn: "Foot of the Devil's Tooth",
        type: PointOfInterestType.VIEWPOINT,
        ...locate(MUELA_TRACK, 'base'),
        day: 1,
        minutes: 85,
      },
      {
        name: 'Muela del Diablo',
        nameEn: "Devil's Tooth",
        type: PointOfInterestType.VIEWPOINT,
        ...locate(MUELA_TRACK, 'top'),
        day: 1,
        minutes: 40,
      },
      {
        name: 'Fin',
        nameEn: 'End',
        type: PointOfInterestType.END,
        ...locate(MUELA_TRACK, 'end'),
        day: 1,
        minutes: 165,
      },
    ],
  },
];

export const GEAR: {
  category: GearCategory;
  es: string;
  en: string;
  required: boolean;
}[] = [
  {
    category: GearCategory.CLOTHING,
    es: 'Chamarra impermeable',
    en: 'Waterproof jacket',
    required: true,
  },
  {
    category: GearCategory.WATER,
    es: 'Dos litros de agua',
    en: 'Two liters of water',
    required: true,
  },
  {
    category: GearCategory.EQUIPMENT,
    es: 'Protector solar y gorra',
    en: 'Sunscreen and cap',
    required: false,
  },
];
