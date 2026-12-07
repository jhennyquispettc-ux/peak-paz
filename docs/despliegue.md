# Despliegue con Vercel, Render y Supabase

| Parte | Plataforma | Configuración |
| --- | --- | --- |
| Web en React | Vercel | `frontend/vercel.json`. Reenvía `/api/*` a la API, por lo que el navegador no necesita CORS |
| API en NestJS | Render | `render.yaml`. Al arrancar aplica migraciones y datos iniciales |
| Servicio en Python | Render | `render.yaml`. Correo y revisión de documentos |
| PostgreSQL | Supabase | Solo como base de datos. No se usan su autenticación ni su API |
| RabbitMQ | CloudAMQP | Mensajería entre la API y Python |
| Documentos | Cloudinary | El disco gratuito de Render no es permanente |
| Correo | Proveedor SMTP con puerto 2525 | Render gratuito bloquea los puertos 25, 465 y 587 |

Las contraseñas y claves se escriben solo en cada plataforma. Nunca se suben al repositorio ni se comparten por chat.

## 1. Supabase

1. Crear una cuenta en https://supabase.com y un proyecto `peak-paz` en la región East US (North Virginia), cercana a Render.
2. Guardar la contraseña de la base en un lugar seguro.
3. Desactivar **Data API** en la configuración del proyecto. Es obligatorio: la API de Peak Paz controla los permisos y sus tablas no tienen políticas RLS, por lo que no deben quedar accesibles por otra vía.
4. En **Connect**, abrir **Session pooler** y anotar el servidor, el usuario (`postgres.<referencia>`) y el puerto 5432. No usar la conexión directa, que en el plan gratuito es solo IPv6, ni el puerto 6543.
5. En la configuración de la base, descargar el certificado SSL. Su contenido completo será `DB_SSL_CA`.

## 2. CloudAMQP, Cloudinary y correo

1. En CloudAMQP, crear una instancia gratuita y copiar la dirección `amqps://`.
2. En Cloudinary, copiar Cloud name, API key y API secret.
3. En el proveedor de correo, por ejemplo Brevo, verificar el remitente y crear una clave SMTP. La dirección tiene la forma `smtp://usuario:clave@servidor:2525`. Los símbolos especiales del usuario y la clave se codifican, por ejemplo `@` como `%40`.

## 3. Render

1. La rama `main` debe contener `render.yaml`.
2. Elegir **New > Blueprint** y conectar el repositorio con la rama `main`.
3. Completar las variables:

| Variable | Valor |
| --- | --- |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD` | Los del Session pooler de Supabase |
| `DB_SSL_CA` | El contenido completo del certificado |
| `RABBITMQ_URL` | La dirección de CloudAMQP |
| `DOCUMENT_BASE_URL` | `https://peak-paz-api.onrender.com` |
| `VERIFICATION_WAKE_URL` | `https://peak-paz-verification-python.onrender.com/health` |
| `SMTP_URL`, `MAIL_FROM` | Los del proveedor de correo |
| `PUBLIC_WEB_URL` | La dirección de Vercel, sin barra final |
| `PAYMENT_RETURN_URL`, `PAYMENT_CANCEL_URL` | La dirección de Vercel con `/pagos/confirmar` y `/pagos/cancelado` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Administrador inicial, con una contraseña distinta de la local |
| `CLOUDINARY_*` | Las tres claves de Cloudinary |

`JWT_SECRET` se genera solo y Python toma sus variables de la API. Si la dirección de Vercel aún no se conoce, se escribe una provisional y se corrige en el paso 4.

4. Si Render asigna otra dirección a la API, corregirla en `frontend/vercel.json` y en las variables.
5. Comprobar que `/api/health` responda con estado `ok`.

## 4. Vercel

1. Crear un proyecto desde el repositorio, con **Root Directory** en `frontend` y sin variables `VITE_*`.
2. Copiar la dirección de producción y corregir con ella `PUBLIC_WEB_URL`, `PAYMENT_RETURN_URL` y `PAYMENT_CANCEL_URL` en Render.
3. Crear un token en la configuración de la cuenta, con vencimiento.
4. Anotar el Project ID del proyecto y el identificador de la cuenta o equipo.

`vercel.json` desactiva el despliegue automático de Vercel. Solo publica el CI/CD.

## 5. GitHub Actions

En **Settings > Secrets and variables > Actions** se crean:

| Secret | Origen |
| --- | --- |
| `RENDER_API_DEPLOY_HOOK` | Deploy Hook de `peak-paz-api` |
| `RENDER_VERIFICATION_DEPLOY_HOOK` | Deploy Hook de `peak-paz-verification-python` |
| `VERCEL_TOKEN` | Token de Vercel |
| `VERCEL_ORG_ID` | Identificador de la cuenta o equipo |
| `VERCEL_PROJECT_ID` | Identificador del proyecto |

| Variable | Valor |
| --- | --- |
| `API_URL` | `https://peak-paz-api.onrender.com` |
| `VERIFICATION_URL` | `https://peak-paz-verification-python.onrender.com` |
| `WEB_URL` | La dirección de Vercel |
| `DEPLOY_ENABLED` | `true`, al final, cuando todo lo anterior esté listo |

Luego se ejecuta **Actions > CI/CD > Run workflow** en `main`. En **Settings > Rules** conviene exigir pull request y los controles Backend, Frontend, Integración y contenedores y Umbral de cobertura antes de unir a `main`.

## Qué hace el CI/CD

1. En cada pull request y en cada cambio de `develop` o `main` compila, revisa y prueba los tres componentes.
2. En `main`, si todo pasa, pide a Render publicar ese mismo commit.
3. Espera a que la API y Python respondan con esa versión en la cabecera `X-Release`.
4. Publica la web en Vercel y comprueba la página y su conexión con la API.

Antes de publicar, el flujo exige además dos controles de calidad.

- **Auditoría de dependencias.** Los trabajos Backend y Frontend ejecutan `npm audit --audit-level=high --omit=dev` y fallan si una dependencia de producción tiene una vulnerabilidad alta o crítica. El microservicio de Python no se audita en el CI porque sus versiones están fijadas y una herramienta como `pip-audit` marcaría avisos que no se pueden resolver sin cambiar el entorno de ejecución.
- **Umbral de cobertura.** El trabajo Umbral de cobertura combina la cobertura de las pruebas unitarias y de integración del backend y falla si las líneas están por debajo del 80 % o las ramas por debajo del 75 %. El resumen combinado se publica como artefacto `coverage-merged` y en el resumen de la ejecución.

### Cobertura de pruebas en local

Desde `backend/`, `npm run test:cov` mide las pruebas unitarias y escribe el reporte en `backend/coverage/unit`. Desde la raíz del repositorio, `npm run test:integration:cov` levanta los contenedores, ejecuta las pruebas de integración y escribe el reporte en `backend/coverage/integration`. Después, `npm run coverage:check --prefix backend` combina ambos reportes, imprime las cifras de líneas, sentencias, ramas y funciones, y termina con error si no se alcanzan los umbrales. El resultado combinado queda en `backend/coverage/merged/coverage-summary.json`.

Ambas mediciones usan la misma lista de archivos, definida en `backend/coverage.shared.ts`. Se excluyen únicamente los archivos sin lógica propia de negocio: las pruebas, las migraciones, las semillas de datos, `data-source.ts`, `main.ts`, `instrument.ts`, `openapi-export.ts` y los archivos `*.module.ts` que solo declaran el cableado de Nest. Los servicios, casos de uso, dominio, adaptadores, guardas, filtros y controladores siempre se miden.

Si una prueba falla no se publica nada. Si falla después de publicar, el flujo lo avisa pero no revierte solo: la versión anterior se restaura desde Render o Vercel. Las migraciones no se revierten al restaurar.

## Evidencia en producción

Dos herramientas permiten demostrar el sistema publicado. Se ejecutan solo después de que el propietario configure las claves de PayPal sandbox en Render (`PAYMENT_DRIVER=paypal`, `PAYPAL_CLIENT_ID` y `PAYPAL_CLIENT_SECRET`) y cree las cuentas de prueba descritas más abajo.

### Flujo completo con `scripts/production-flow.mjs`

El script recorre dos reservas con cuentas de prueba y registra cada paso (hora, método, ruta, estado HTTP, identificadores y milisegundos) en la consola, en `flow-evidence.json` y en `flow-evidence.md`.

1. Flujo A: el turista solicita la reserva, el guía la acepta, el turista paga, se adelanta la fecha, ambos marcan el inicio del tour, el sistema lo completa y el administrador marca la liquidación como pagada.
2. Flujo B: el turista solicita otra reserva, el guía la acepta, el turista paga y luego cancela con más de 7 días de anticipación, lo que genera el reembolso completo.

La finalización del tour la realiza la tarea programada `booking-completion` de la API, que corre cada 5 minutos y no tiene un endpoint que la dispare. El script espera hasta el siguiente ciclo, por lo que esa fase tarda como máximo 5 minutos. Con la API dormida en el plan gratuito, la tarea no corre hasta que el servicio despierte.

Las únicas escrituras directas en la base son dos sentencias `UPDATE` sobre la tabla `bookings` que adelantan `tour_date`, `start_time` y `ends_at`. Cada una filtra por el identificador exacto de una reserva creada por el mismo script y exige el estado esperado, y el script se detiene si no afecta exactamente una fila.

| Variable | Uso |
| --- | --- |
| `FLOW_API_URL` | Dirección base de la API, por ejemplo `https://peak-paz-api.onrender.com/api` |
| `FLOW_CONFIRM` | Debe valer `yes` cuando la API no es local. Sin ella el script se niega a ejecutarse |
| `FLOW_TOURIST_EMAIL`, `FLOW_TOURIST_PASSWORD` | Turista de prueba con el correo confirmado |
| `FLOW_GUIDE_EMAIL`, `FLOW_GUIDE_PASSWORD` | Guía de prueba aprobado, con una ruta aprobada y horario semanal que incluya la hora de inicio |
| `FLOW_ADMIN_EMAIL`, `FLOW_ADMIN_PASSWORD` | Administrador de la plataforma |
| `FLOW_DATABASE_URL` | Cadena de conexión de la base. En Supabase se usa el Session pooler |
| `FLOW_DATABASE_SSL`, `FLOW_DATABASE_CA` | `true` y el certificado de Supabase para conectar con TLS verificado |
| `FLOW_START_TIME`, `FLOW_ROUTE_SLUG`, `FLOW_PEOPLE_COUNT` | Opcionales. Hora de inicio (por defecto `07:00`), ruta a reservar y personas |
| `FLOW_APPROVAL_TIMEOUT_MIN`, `FLOW_COMPLETION_TIMEOUT_MIN` | Opcionales. Minutos de espera de la aprobación de PayPal (15) y de la finalización (12) |

Las credenciales se leen solo del entorno y nunca se escriben en los archivos de evidencia.

```
node scripts/production-flow.mjs --out=evidencia
node scripts/production-flow.mjs --out=evidencia --resume=evidencia/flow-state.json
```

Con PayPal sandbox, el script imprime la dirección de aprobación de cada pago. El propietario la abre en el navegador, inicia sesión con la cuenta compradora de prueba y aprueba. El script reintenta el cobro cada 15 segundos hasta recibir la confirmación. Si el proceso se interrumpe, `--resume` retoma desde la última fase con el archivo `flow-state.json`. Con la pasarela simulada, que se usa en local, no hace falta ninguna aprobación.

Las pausas entre peticiones respetan el límite de 5 por minuto en el inicio de sesión y de 10 por minuto en pagos. Una respuesta 429 hace que el script espere el tiempo indicado en `Retry-After`.

### Prueba de carga con `.github/workflows/load-test.yml`

Se ejecuta a mano desde **Actions > Load test > Run workflow** y lanza k6 1.3.0 con `load/k6-production.js` contra los endpoints públicos: catálogo (`/routes?limit=100`), detalle de ruta, itinerario y `/departures?routeSlug=...`. Antes de medir, una fase de calentamiento llama a `/health` hasta que la API despierte. Los umbrales son p95 menor a 1500 ms y menos de 1 % de fallos. Al terminar sube `k6-summary.json` y `k6-summary.md` como artefacto y escribe la tabla en el resumen del trabajo.

La API limita a 100 peticiones por minuto por IP y todas las peticiones salen de un solo ejecutor de GitHub. Por eso la tasa máxima aceptada es 1.4 peticiones por segundo, 84 por minuto, y el valor por defecto es 1. El flujo rechaza valores mayores y duraciones fuera del rango de 10 a 300 segundos. Superar ese límite solo produciría respuestas 429 y no mediría la capacidad real de la API.

### Variables de seguridad y monitoreo

| Variable | Dónde | Significado | Valor por defecto | Valor en producción |
| --- | --- | --- | --- | --- |
| `CORS_ORIGINS` | API | Lista de orígenes permitidos separados por coma | Vacío, equivale a `PUBLIC_WEB_URL` | Vacío |
| `RATE_LIMIT_ENABLED` | API | Activa los límites de solicitudes por IP | `true` | `true` |
| `TRUST_PROXY_HOPS` | API | Cantidad de proxies confiables delante de la API para leer la IP real del cliente | `0` | `4` (Vercel, Cloudflare y el balanceador de Render) |
| `SENTRY_DSN` | API | Dirección del proyecto de Sentry para los errores del servidor | Vacío, Sentry desactivado | El DSN del proyecto de Sentry de la API |
| `SENTRY_ENVIRONMENT` | API | Nombre del entorno que se muestra en Sentry | Vacío, usa el entorno de ejecución | `production` |
| `VITE_SENTRY_DSN` | Web, en Vercel | Dirección del proyecto de Sentry para los errores del navegador | Vacío, Sentry desactivado | El DSN del proyecto de Sentry de la web |
| `VITE_SENTRY_ENVIRONMENT` | Web, en Vercel | Nombre del entorno que se muestra en Sentry | Vacío, usa el modo de Vite | `production` |

Los límites son compartidos por IP. Hay un cupo general de 100 solicitudes por minuto para toda la API, uno de 5 por minuto compartido entre inicio de sesión, registros, reenvío de correo y recuperación, y uno de 10 por minuto compartido entre pagos y subida de documentos. La ruta `/health` no se limita.

#### Verificación de `TRUST_PROXY_HOPS` después del despliegue

1. Intentar un inicio de sesión con credenciales incorrectas desde `https://peak-paz.vercel.app`.
2. En los registros de Render, buscar la línea JSON con el evento `login_failed` y leer el campo `ip`.
3. El valor debe ser la IP pública de quien hizo la prueba. Se puede consultar en un sitio como `https://api.ipify.org`.
4. Si aparece una IP interna de Vercel o de Render, ajustar `TRUST_PROXY_HOPS` y repetir la prueba. Con un valor demasiado alto la IP puede ser falsificable y con uno demasiado bajo todos los usuarios comparten el mismo cupo.
5. Si los límites bloquearan a usuarios legítimos mientras se ajusta, definir `RATE_LIMIT_ENABLED=false` en Render como interruptor de emergencia y volver a `true` al terminar.

#### Limitación conocida

Delante de la API hay cuatro saltos: Vercel, que reenvía `/api`, Cloudflare, que Render coloca delante de sus servicios, y el balanceador de Render. El 6 de diciembre de 2026 se comprobó que con `TRUST_PROXY_HOPS=2` los registros mostraban direcciones de Cloudflare para todos los usuarios, por lo que todos compartían el mismo cupo. Con el valor 4, un inicio de sesión fallido hecho desde `https://peak-paz.vercel.app` registró la IP pública de quien hizo la prueba.

Quien llama directamente a la dirección de Render, sin pasar por Vercel, puede enviar un encabezado `X-Forwarded-For` falso y aparentar otra IP para eludir los límites por IP. La misma prueba lo confirmó: una llamada directa con una IP inventada en ese encabezado quedó registrada con esa IP. El bloqueo por cuenta, de 15 minutos tras 5 intentos fallidos de inicio de sesión, sigue acotando los intentos de adivinar una contraseña aunque la IP cambie.

## Límites del plan gratuito

- Render apaga los servicios sin uso y la primera visita tarda. Conviene abrir la web unos minutos antes de presentar.
- Los trabajos programados de la API no corren mientras está apagada.
- Supabase pausa los proyectos gratuitos después de una semana sin actividad y limita la base a 500 MB.
- Los pagos siguen en modo de prueba y Swagger no se publica en producción. El contrato está en `docs/openapi.json`.
