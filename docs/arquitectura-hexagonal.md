# Arquitectura hexagonal del backend de Peak Paz

Este documento describe la arquitectura hexagonal (puertos y adaptadores) que sigue el backend y que se aplica de forma progresiva a cada contexto del sistema. Los contextos migrados son pagos (`payments`), reservas (`bookings`), salidas grupales (`group-departures`), guías (`guides`), agencias (`agencies`), verificación (`verification`), rutas (`routes`), configuración (`settings`), reseñas (`reviews`), sanciones (`strikes`), notificaciones (`notifications`), mensajería (`messaging`), usuarios (`users`) y acceso (`auth`). Con ellos todos los contextos de `backend/src/modules` son hexagonales, y cualquier contexto nuevo debe seguir las mismas convenciones.

## 1. Objetivo

La lógica de negocio debe poder leerse, probarse y modificarse sin conocer NestJS, TypeORM, PayPal, el correo o la cola de mensajes. Para lograrlo, el código se divide en capas con una regla de dependencia única: las capas internas no conocen a las externas.

```
infrastructure  ──depende de──>  application  ──depende de──>  domain
```

## 2. Estructura por contexto

```
backend/src/modules/<contexto>/
  domain/            entidades, reglas puras, enumeraciones y errores de dominio
  application/       casos de uso (servicios de aplicación)
    ports/           interfaces de salida y su token de inyección
  infrastructure/
    persistence/     entidades TypeORM, mappers y repositorios que implementan los puertos
    http/            controladores y DTO de entrada y salida
    adapters/        adaptadores que conectan un puerto con los casos de uso de otro contexto
    payment/         adaptadores de proveedores externos (en pagos: PayPal y simulado)
    scheduling/      tareas programadas que invocan casos de uso
  <contexto>.module.ts   cableado de Nest: asocia cada token con su adaptador
```

Elementos compartidos entre contextos, sin dependencia de frameworks en la parte pura:

```
backend/src/common/
  domain/            DomainError, referencias de solo lectura a otros contextos, errores de catálogo
  application/       UnitOfWork, puertos transversales (reloj, registro, configuración, notificaciones)
  infrastructure/    adaptadores de esos puertos y mappers de referencias
```

## 3. Capas y reglas de dependencia

### 3.1 Dominio (`domain/`)

Contiene la información y las reglas que no cambian aunque cambie la tecnología.

* Entidades y objetos de valor en TypeScript puro (interfaces y funciones), por ejemplo `Booking`, `GroupDeparture`, `Payment`, `Payout`.
* Reglas puras con sus pruebas unitarias: `cancellation-policy`, `payout-rules`, `complaint-rules`, `money`, `booking-schedule`, `reschedule-rules`, `tour-checks`, `booking-code`, `participants`.
* Errores de dominio (`bookings.errors.ts`, `payments.errors.ts`, `group-departures.errors.ts`).
* No importa `@nestjs/*`, `typeorm`, `express`, `class-validator`, ni nada de `infrastructure/` o `application/`.

### 3.2 Aplicación (`application/`)

Contiene los casos de uso. Cada servicio de aplicación orquesta el dominio y los puertos.

* Solo importa su propio `domain/`, sus `ports/` y utilidades puras de `src/common` (`domain`, `application`, `time`, `types`, `enums`).
* Puede usar `@Injectable()` e `@Inject(TOKEN)` de `@nestjs/common`. No puede usar nada más de Nest, en particular ninguna excepción HTTP.
* Recibe y devuelve objetos de dominio o estructuras simples. Nunca DTO, entidades del ORM ni `EntityManager`.
* Otros contextos se usan por su `domain/` o por los puertos y casos de uso que exportan. Nunca se importan su `infrastructure/`, sus entidades TypeORM ni sus repositorios.

### 3.3 Infraestructura (`infrastructure/`)

Puede importar todo lo anterior y cualquier framework.

* `persistence/`: entidades TypeORM (`*.entity.ts`), mappers entre dominio y ORM, y repositorios `TypeOrm*Repository` que implementan los puertos.
* `http/`: controladores y DTO. Un controlador solo llama a casos de uso y convierte el resultado en DTO. Nunca usa repositorios ni TypeORM.
* `adapters/`: implementaciones de puertos que envuelven los casos de uso exportados por otro contexto. Si ese contexto cambia por dentro, solo cambia el adaptador.
* `scheduling/`: clases con `@Interval` que llaman al caso de uso y registran los errores. La tarea programada no contiene lógica.

## 4. Puertos y adaptadores

Un puerto es una interfaz acompañada de un token `Symbol` que se exporta en el mismo archivo.

```ts
export interface BookingRepository {
  lockById(id: string, tx: TransactionContext): Promise<Booking | null>
  insert(data: NewBooking, tx?: TransactionContext): Promise<Booking>
}
export const BOOKING_REPOSITORY = Symbol('BOOKING_REPOSITORY')
```

El caso de uso recibe el puerto con `@Inject(BOOKING_REPOSITORY)` y el módulo lo enlaza con el adaptador:

```ts
{ provide: BOOKING_REPOSITORY, useClass: TypeOrmBookingRepository }
```

Puertos creados en esta etapa:

| Contexto | Puerto | Adaptador |
| --- | --- | --- |
| reservas | `BookingRepository`, `DisputeRepository`, `RescheduleRepository`, `TourHelpRepository` | repositorios TypeORM en `infrastructure/persistence` |
| reservas | `GuideDirectory` | `GuideDirectoryAdapter` (envuelve guías) |
| reservas | `RouteCatalog` | `RouteCatalogAdapter` (usa el caso de uso `RouteCatalogService` de rutas, que lee dentro de la transacción recibida) |
| reservas | `GuideAgendaSource` | `GuideAgendaAdapter` (envuelve disponibilidad del guía) |
| salidas grupales | `GroupDepartureRepository` | `TypeOrmGroupDepartureRepository` |
| salidas grupales | `AgencyDirectory` | `AgencyDirectoryAdapter` (envuelve agencias) |
| pagos | `PaymentRepository`, `PayoutRepository` | repositorios TypeORM |
| pagos | `PaymentGateway` | `PayPalPaymentGateway` y `FakePaymentGateway`, según `PAYMENT_DRIVER` |
| pagos | `ComplaintRepository` | `ComplaintRepositoryAdapter` (envuelve reclamos) |
| pagos | `StrikeIssuer`, `PenaltySettlement`, `CancellationCases` | adaptadores que llaman a los casos de uso de sanciones (`StrikeIssuerService`, `FinesService`, `CancellationReviewsService`) |
| pagos | `ComplaintRepository` | `TypeOrmComplaintRepository`, que vive en sanciones porque esa tabla también alimenta las multas y se exporta con su token desde `StrikesModule` |
| pagos | `ProviderDirectory`, `PaymentTerms` | adaptador sobre guías y agencias, y valor de configuración |
| guías | `GuideRepository`, `GuideDocumentRepository`, `GuideRouteRepository`, `GuideScheduleRepository`, `GuideRouteCatalog` | repositorios TypeORM y `GuideRouteCatalogAdapter` (usa `RouteCatalogService` de rutas) |
| agencias | `AgencyRepository`, `AgencyDocumentRepository` | repositorios TypeORM |
| verificación | `EmailVerificationRepository`, `DocumentReviewRepository`, `InterviewRepository` | repositorios TypeORM |
| verificación | `ProviderSubjects`, `UserAccounts`, `VerificationSettings` | adaptadores sobre guías y agencias, usuarios y configuración |
| verificación | `OutboxPublisher`, `VerificationMessaging` | `OutboxPublisherAdapter` (buzón de salida) y `ProviderMessagingAdapter` (RabbitMQ) |
| rutas | `RouteRepository`, `PointOfInterestRepository`, `GearRecommendationRepository`, `RoutePhotoRepository`, `SpeciesRepository` | repositorios TypeORM en `infrastructure/persistence` |
| rutas | `TrackParser` | `FastXmlGpxParser` (lee GPX con `fast-xml-parser`) |
| rutas | `WeatherProvider` (principal y de respaldo) y `WeatherCacheOptions` | `OpenMeteoProvider`, `MetNorwayProvider` y un valor tomado de `AppConfig` |
| configuración | `SettingRepository` | `TypeOrmSettingRepository` |
| común | `FileStorage` | `StorageService` (Cloudinary o disco local), enlazado con `useExisting` |
| reseñas | `ReviewRepository`, `ProviderRatings` | `TypeOrmReviewRepository` y `ProviderRatingsAdapter` (actualiza el promedio mediante `GuideDirectoryService` y `AgencyDirectoryService`) |
| sanciones | `StrikeRepository`, `CancellationReviewRepository`, `ComplaintDeductions` | repositorios TypeORM en `infrastructure/persistence` |
| sanciones | `SanctionedProviders`, `AccountSuspension` | `SanctionedProvidersAdapter` (guías y agencias por sus servicios de directorio) y `AccountSuspensionAdapter` (usuarios por `UserAccountsService`) |
| notificaciones | `NotificationRepository`, `EmailQueue`, `EmailSender` | `TypeOrmNotificationRepository`, `OutboxEmailQueue` (buzón de salida) y `MailerEmailSender` (correo) |
| notificaciones | `RecipientDirectory` | `RecipientDirectoryAdapter` (destinatario y administradores activos por `UserAccountsService`) |
| usuarios | `UserRepository`, `GuideIdentity` | `TypeOrmUserRepository` y `GuideIdentityAdapter` (bloquea y consulta el perfil del guía por `GuideProfilesService`) |
| acceso | `PasswordHasher`, `TokenSigner`, `AuthSecurityEvents`, `GuideAccessLookup` | `ScryptPasswordHasher`, `JwtTokenSigner`, `SecurityEventsAdapter` (registro de seguridad y detector de abuso) y `GuideAccessAdapter` (por `GuideProfilesService`) |
| mensajería | `MessageBroker`, `WorkerWake` | `AmqpMessageBroker` (RabbitMQ) y `HttpWorkerWake` |
| común | `UnitOfWork`, `Clock`, `AppLogger`, `PlatformSettings`, `Notifications` | `TypeOrmUnitOfWork`, `SystemClock`, `NestAppLogger`, `SettingsService` (enlazado con `useExisting` desde `SettingsModule`), `NotificationsService` (enlazado con `useExisting` desde `NotificationsModule`) |


### 4.1 Almacenamiento, mensajería y buzón de salida

* `FileStorage` (`common/application/ports/file-storage.port.ts`) expone guardar, abrir y borrar archivos. Los casos de uso no conocen Cloudinary ni el disco.
* El buzón de salida y RabbitMQ se ocultan tras puertos (`OutboxPublisher`, `VerificationMessaging`). Los consumidores decorados con `@OnOutboxMessage` y los oyentes de mensajes viven en `infrastructure/messaging` y solo llaman a casos de uso.
* `AppLogger` recibe el contexto en cada llamada, por ejemplo `log(mensaje, ServicioX.name)`, de modo que cada registro muestra el caso de uso que lo emitió.

### 4.2 Rutas y configuración

* `RouteCatalogService` (`routes/application`) es el caso de uso que exporta `RoutesModule` para los demás contextos. Ofrece `findById`, `getById`, `findPublishedBySlug` y `tourInterval`, y todos aceptan un `TransactionContext` opcional.
* `TourIntervalService.forTour(route, fecha, hora, tx?)` pasa la transacción a `PointOfInterestRepository.findItineraryStops`, de modo que la lectura de las paradas usa la conexión del llamador. Una prueba unitaria comprueba que se entrega la misma transacción.
* El itinerario (`itinerary.ts`), el intervalo del tour (`tour-interval.ts`), el resumen del trazado (`track.ts`) y las reglas de la ruta (`route-rules.ts`) son funciones puras del dominio.
* El pronóstico del clima se obtiene con dos `WeatherProvider`. `WeatherService` guarda el resultado en memoria según `WeatherCacheOptions`, usa el reloj del puerto `Clock` y recurre al proveedor de respaldo si el principal falla.
* `SettingsService` implementa el puerto común `PlatformSettings` y mantiene su caché de un minuto con `Clock`. `PlatformAdaptersModule` reexporta `SettingsModule`, por lo que `PLATFORM_SETTINGS` sigue disponible de forma global.

### 4.3 Reseñas, sanciones, notificaciones y mensajería

* `reviews` y `strikes` leen la configuración por el puerto global `PLATFORM_SETTINGS` y ya no importan `SettingsModule`. Las claves `REVIEW_WINDOW_DAYS`, `STRIKE_VALIDITY_MONTHS`, `STRIKE_HIDDEN_DAYS`, `MAX_FINE_PERCENT`, `STRIKES_TO_HIDE` y `STRIKES_TO_SUSPEND` se agregaron a `PlatformSettingKey`.
* Los dos contextos ya no usan `GUIDE_REPOSITORY` ni `AGENCY_REPOSITORY`. Cada uno define su puerto (`ProviderRatings` y `SanctionedProviders`) y su adaptador envuelve los servicios de directorio de guías y agencias, que ganaron `findAccount`, `findAccountByUserId`, `updateRating` y `hideUntil`.
* `ProviderKind` y `SanctionedProvider` viven en `common/domain/provider.ts` y el fragmento SQL que filtra por proveedor en `common/infrastructure/provider-filter-sql.ts`, para que el dominio no contenga SQL.
* `NotificationsService` implementa el puerto común `Notifications` y `NotificationsModule` lo publica con el token `NOTIFICATIONS`. El envío del correo es un caso de uso aparte (`NotificationDeliveryService`) que `NotificationEmailConsumer` invoca desde el buzón de salida.
* `messaging` separa el dominio (`messaging.contracts.ts`, con los nombres de intercambio y colas y el sobre del mensaje) del puerto `MessageBroker`. `AmqpMessageBroker` conserva la topología y el formato de los mensajes sin cambios. El módulo del buzón de salida (`OutboxInfrastructureModule`) vive ahora en `messaging/infrastructure/outbox`.
* La suspensión de la cuenta (`AccountSuspension`) y la lectura del destinatario de una notificación (`RecipientDirectory`) usan `UserAccountsService`, el caso de uso que `UsersModule` exporta. Ningún otro contexto lee la entidad `User` fuera de las relaciones del ORM.

### 4.4 Usuarios y acceso

* `users` conserva los tipos puros `User`, `UserCredentials`, `UserRole`, `UserStatus` y `Language`. Los demás contextos importan `UserRole` desde `users/domain/users.enums.ts` y `AuthenticatedUser` desde `auth/domain/authenticated-user.ts`.
* `UserAccountsService` es la puerta de entrada para otros contextos: búsqueda por identificador (con transacción opcional), credenciales por correo, registro, suspensión, confirmación de correo, administradores activos y contador de intentos fallidos.
* La actualización del perfil propio bloquea primero el perfil del guía con `GuideIdentity` y lee al usuario con la conexión de la misma transacción.
* `auth` expone `AuthService` (registro y acceso con bloqueo de cuenta de 15 minutos tras 5 intentos, `ACCOUNT_LOCKED` con `Retry-After`) y `SessionAuthenticator` (token, suspensión, correo confirmado y estado de aprobación del guía). Las reglas puras están en `session-access.ts` y `login-lockout.ts`.
* `JwtAuthGuard`, `RolesGuard` y los decoradores `Public`, `Roles`, `CurrentUser`, `AllowUnverifiedEmail` y `RequiresCurrentDocuments` viven en `auth/infrastructure/http`. El guardia solo lee los metadatos y delega en `SessionAuthenticator`.
* El filtro global también envía `Retry-After` cuando un `DomainError` trae `retryAfterSeconds`.

## 5. Transacciones y bloqueos

La transacción se expresa con el puerto `UnitOfWork`:

```ts
export interface UnitOfWork {
  run<T>(work: (tx: TransactionContext) => Promise<T>): Promise<T>
}
```

* `TransactionContext` es opaco para la aplicación. El adaptador `TypeOrmUnitOfWork` usa `dataSource.transaction` y entrega el `EntityManager` como contexto.
* Cada repositorio acepta ese contexto y lo convierte con `tx as EntityManager`. Toda lectura dentro de una transacción usa la conexión de esa transacción. Leer fuera de ella agotaba el grupo de conexiones.
* Los bloqueos pesimistas viven dentro del adaptador del repositorio con métodos como `lockById`, que ejecutan `SELECT ... FOR UPDATE` y devuelven la entidad ya mapeada. El caso de uso solo expresa la intención de bloquear.
* Las notificaciones y el buzón de salida (outbox) participan de la misma transacción porque el puerto `Notifications` recibe el mismo contexto.

## 6. Errores

* El dominio y la aplicación lanzan subclases de `DomainError` (`common/domain/domain-error.ts`), que no depende de Nest. Cada subclase declara el código del catálogo y el mensaje:

```ts
export class NotEnoughSeatsError extends DomainError {
  constructor(left: number) {
    super('NOT_ENOUGH_SEATS', `Only ${left} seats are left in this departure.`)
  }
}
```

* El filtro global `HttpExceptionFilter` reconoce `DomainError`, busca el código en `problem-catalog.ts` y responde con el estado, el `type` y el `title` del catálogo. El `detail` es el mensaje del error. Las respuestas HTTP son idénticas a las que producían las excepciones de Nest.
* Un código que no existe en el catálogo produce una respuesta 500 genérica. La prueba `problem-catalog.spec.ts` impide que ocurra porque busca también el patrón `super('CODIGO'` en el código fuente.
* Los errores de guías, agencias, verificación, rutas, configuración, reseñas, sanciones, notificaciones y mensajería viven en el `domain` de su contexto (`routes.errors.ts`, `settings.errors.ts`, `reviews.errors.ts`, `strikes.errors.ts`, `notifications.errors.ts`, `messaging.errors.ts`). Ya no existe `common/domain/catalog-errors.ts`.
* `DomainError` acepta un tercer argumento opcional `status`, que el filtro prefiere al del catálogo. Se usa donde el estado histórico difiere del catálogo (`DOCUMENTS_INCOMPLETE` con 400 en guías y agencias, y `EMAIL_NOT_VERIFIED` con 400 al aprobar una guía) para no cambiar las respuestas.

## 7. Cómo se verifica la arquitectura

La prueba `backend/src/architecture.spec.ts` recorre los archivos de `domain/` y `application/` de cada contexto de la lista `HEXAGONAL_CONTEXTS` y falla si encuentra:

* importaciones de `typeorm`, `express`, `class-validator` o `class-transformer`
* importaciones de `@nestjs/*` en el dominio, o distintas de `Injectable` e `Inject` de `@nestjs/common` en la aplicación
* importaciones de archivos de `infrastructure/`, controladores o entidades del ORM
* importaciones de otro contexto que no figure en la lista, o de otro contexto fuera de su `domain/` y `application/`
* importaciones de la `infrastructure/` de otro contexto desde `domain/` o `application/`
* importaciones de `src/common` fuera de las carpetas puras (`domain`, `application`, `time`, `types`, `enums`)

También falla si una carpeta de `backend/src/modules` no figura en `HEXAGONAL_CONTEXTS`, si un archivo fuera de `infrastructure/persistence` importa una entidad TypeORM o un repositorio `typeorm-*.repository` de otro contexto (las relaciones del ORM entre entidades de persistencia sí se permiten), o si un controlador de `infrastructure/http` importa un repositorio o TypeORM. La prueba incluye casos que comprueban que el detector marca cada una de estas violaciones.

Para incorporar un contexto nuevo, se agrega su nombre a `HEXAGONAL_CONTEXTS`, se crea la estructura de carpetas y se corrigen las violaciones que la prueba señale.

## 8. Pruebas

* El dominio se prueba con pruebas unitarias sin ningún doble de prueba.
* Los casos de uso se prueban con implementaciones en memoria de los puertos, sin base de datos ni Nest. Ejemplos: `departures.service.spec.ts` y `booking-payments.service.spec.ts`.
* La integración extremo a extremo (`backend/test/*.e2e-spec.ts`) valida el cableado real con PostgreSQL, RabbitMQ y el correo.
* El esquema de la base de datos no cambia con la migración. Las entidades TypeORM conservan sus nombres y columnas, y `data-source.ts` también busca entidades en `infrastructure/persistence`.

## 9. Ejemplo real: inscribirse a una salida grupal

Petición: `POST /api/departures/:id/bookings` con `{ "peopleCount": 2 }` enviada por un turista autenticado.

### 9.1 Controlador (`infrastructure/http/departures.controller.ts`)

El controlador valida el DTO, llama al caso de uso y convierte el resultado.

```ts
async join(user, id, dto): Promise<BookingDto> {
  return BookingDto.fromEntity(
    await this.departures.join(user.id, id, dto.peopleCount),
  )
}
```

No conoce repositorios ni TypeORM. Los errores de dominio que lance el caso de uso llegan al filtro global.

### 9.2 Caso de uso (`application/departures.service.ts`)

```ts
async join(touristId, id, peopleCount): Promise<Booking> {
  const paymentMinutes = await this.settings.getNumber('PAYMENT_WINDOW_MIN')

  const bookingId = await this.unitOfWork.run(async (tx) => {
    const departure = await this.departures.lockById(id, tx)
    if (!departure || isHiddenAgency(departure, this.clock.now())) {
      throw new DepartureNotFoundError()
    }
    if (await this.bookings.existsSeatHolding(id, touristId, tx)) {
      throw new AlreadyJoinedError()
    }
    await this.agencyDepartures.assertOpenWithSeats(departure, peopleCount, tx)

    const interval = await this.routes.tourInterval(
      departure.routeId, departure.departureDate, departure.meetingTime, tx,
    )
    const saved = await this.bookings.insert({ ...datos de la reserva aceptada }, tx)
    return saved.id
  })
  return (await this.bookings.findDetailById(bookingId))!
}
```

Pasos de negocio, en orden:

1. Lee el plazo de pago desde el puerto de configuración.
2. Abre una transacción con `UnitOfWork`.
3. Bloquea la salida con `GroupDepartureRepository.lockById`, de modo que dos inscripciones simultáneas no superen el cupo.
4. Rechaza al turista que ya tiene cupos en esa salida (`BookingRepository.existsSeatHolding`).
5. Verifica que la salida siga abierta y que alcancen los cupos (`assertOpenWithSeats`, que consulta `seatsTakenByDeparture` dentro de la misma transacción).
6. Calcula la duración del tour con el puerto `RouteCatalog`.
7. Inserta la reserva en estado `ACCEPTED` con su plazo de pago y devuelve su identificador.
8. Fuera de la transacción, lee la reserva con todas sus relaciones para responder.

### 9.3 Puertos y adaptadores usados

| Puerto | Adaptador | Qué hace en este caso |
| --- | --- | --- |
| `GroupDepartureRepository` | `TypeOrmGroupDepartureRepository` | `lockById` ejecuta `SELECT ... FOR UPDATE` con el `EntityManager` de la transacción y luego carga la salida con ruta y agencia, convertida a dominio por `toDomainDeparture` |
| `BookingRepository` | `TypeOrmBookingRepository` | `existsSeatHolding`, `seatsTakenByDeparture` e `insert` usan el mismo `EntityManager`. `insert` guarda la entidad `Booking` del ORM y devuelve el objeto de dominio |
| `RouteCatalog` | `RouteCatalogAdapter` | Carga la ruta y las paradas con la conexión de la transacción mediante `RouteCatalogService` |
| `PlatformSettings` | `SettingsService` | Lee el valor numérico de la configuración, con caché de un minuto |
| `UnitOfWork` y `Clock` | `TypeOrmUnitOfWork` y `SystemClock` | Transacción y hora actual |

### 9.4 Persistencia (`infrastructure/persistence`)

El repositorio recibe el contexto opaco, lo convierte en `EntityManager`, ejecuta la consulta con TypeORM y devuelve objetos de dominio mediante los mappers (`group-departure.mapper.ts`, `booking.mapper.ts`). Las entidades `GroupDeparture` y `Booking` de TypeORM no salen de esta carpeta, salvo hacia las pruebas de integración y las relaciones del ORM de otras entidades de persistencia.

### 9.5 Errores posibles

| Situación | Error de dominio | Respuesta |
| --- | --- | --- |
| Salida inexistente u oculta por sanción | `DepartureNotFoundError` | 404 `departure-not-found` |
| El turista ya tiene cupos | `AlreadyJoinedError` | 409 `already-joined` |
| Salida cerrada | `DepartureClosedError` | 409 `departure-closed` |
| Cupos insuficientes | `NotEnoughSeatsError` | 409 `not-enough-seats` |

Si cualquiera de ellos se lanza dentro de la transacción, esta se revierte y el bloqueo se libera.

## 10. Notas para las etapas siguientes

* Cada contexto nuevo sigue la estructura de la sección 2 y se agrega a `HEXAGONAL_CONTEXTS`.
* Las entidades TypeORM de un contexto migrado se ubican en `infrastructure/persistence` con el sufijo `.entity.ts`. `data-source.ts` ya busca en esa ruta.
* Los puertos transversales de `common/application` (reloj, registro, configuración y notificaciones) se reutilizan y no se duplican.
