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

## Límites del plan gratuito

- Render apaga los servicios sin uso y la primera visita tarda. Conviene abrir la web unos minutos antes de presentar.
- Los trabajos programados de la API no corren mientras está apagada.
- Supabase pausa los proyectos gratuitos después de una semana sin actividad y limita la base a 500 MB.
- Los pagos siguen en modo de prueba y Swagger no se publica en producción. El contrato está en `docs/openapi.json`.
