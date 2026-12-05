import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const requireFromBackend = createRequire(
  new URL("../backend/package.json", import.meta.url),
);

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const MIN_GAP_MS = 700;

function parseArguments(argv) {
  const parsed = { out: "", resume: "" };
  for (const argument of argv) {
    if (argument.startsWith("--out=")) parsed.out = argument.slice(6);
    else if (argument.startsWith("--resume="))
      parsed.resume = argument.slice(9);
    else {
      console.error(`Argumento desconocido: ${argument}`);
      process.exit(2);
    }
  }
  if (!parsed.out) {
    console.error(
      "Uso: node scripts/production-flow.mjs --out=<carpeta> [--resume=<flow-state.json>]",
    );
    process.exit(2);
  }
  return parsed;
}

function requiredEnvironment(names) {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    console.error(`Faltan variables de entorno: ${missing.join(", ")}`);
    process.exit(2);
  }
}

const arguments_ = parseArguments(process.argv.slice(2));
requiredEnvironment([
  "FLOW_API_URL",
  "FLOW_TOURIST_EMAIL",
  "FLOW_TOURIST_PASSWORD",
  "FLOW_GUIDE_EMAIL",
  "FLOW_GUIDE_PASSWORD",
  "FLOW_ADMIN_EMAIL",
  "FLOW_ADMIN_PASSWORD",
  "FLOW_DATABASE_URL",
]);

const apiUrl = process.env.FLOW_API_URL.replace(/\/+$/, "");
const apiHost = new URL(apiUrl).hostname;
const isLocalApi = LOCAL_HOSTS.has(apiHost);
if (!isLocalApi && process.env.FLOW_CONFIRM !== "yes") {
  console.error(
    `FLOW_API_URL apunta a ${apiHost}, que no es un servidor local. Para ejecutar el flujo contra ese servidor defina FLOW_CONFIRM=yes.`,
  );
  process.exit(2);
}

const settings = {
  startTime: process.env.FLOW_START_TIME ?? "07:00",
  peopleCount: Number(process.env.FLOW_PEOPLE_COUNT ?? 2),
  daysAheadCompleted: Number(process.env.FLOW_DAYS_AHEAD_COMPLETED ?? 12),
  daysAheadRefunded: Number(process.env.FLOW_DAYS_AHEAD_REFUNDED ?? 15),
  routeSlug: process.env.FLOW_ROUTE_SLUG ?? "",
  approvalTimeoutMinutes: Number(process.env.FLOW_APPROVAL_TIMEOUT_MIN ?? 15),
  completionTimeoutMinutes: Number(
    process.env.FLOW_COMPLETION_TIMEOUT_MIN ?? 12,
  ),
  databaseCa: process.env.FLOW_DATABASE_CA ?? "",
  databaseSsl: process.env.FLOW_DATABASE_SSL === "true",
};

const outputDirectory = resolve(arguments_.out);
mkdirSync(outputDirectory, { recursive: true });
const statePath = join(outputDirectory, "flow-state.json");
const jsonPath = join(outputDirectory, "flow-evidence.json");
const markdownPath = join(outputDirectory, "flow-evidence.md");

const sleep = (milliseconds) =>
  new Promise((done) => setTimeout(done, milliseconds));

let state = {
  startedAt: new Date().toISOString(),
  apiUrl,
  completed: [],
  context: {},
};
if (arguments_.resume) {
  state = JSON.parse(readFileSync(resolve(arguments_.resume), "utf8"));
  if (state.apiUrl !== apiUrl) {
    console.error("El estado a reanudar pertenece a otra FLOW_API_URL.");
    process.exit(2);
  }
}
const evidence = state.evidence ?? [];
state.evidence = evidence;

function saveState() {
  writeFileSync(statePath, JSON.stringify(state, null, 2));
  writeFileSync(
    jsonPath,
    JSON.stringify(
      {
        apiUrl,
        startedAt: state.startedAt,
        generatedAt: new Date().toISOString(),
        entries: evidence,
      },
      null,
      2,
    ),
  );
}

function record(entry) {
  const complete = { at: new Date().toISOString(), ...entry };
  evidence.push(complete);
  const parts = [
    complete.at,
    complete.kind === "http"
      ? `${complete.method} ${complete.path} -> ${complete.status} (${complete.ms} ms)`
      : `${complete.kind.toUpperCase()} ${complete.title}`,
  ];
  if (complete.ids && Object.keys(complete.ids).length > 0) {
    parts.push(JSON.stringify(complete.ids));
  }
  if (complete.note) parts.push(complete.note);
  console.log(parts.join(" | "));
  saveState();
}

function pathOnly(path) {
  return path.split("?")[0];
}

let lastRequestAt = 0;
const tokens = {};

async function call(method, path, { token, body, ids, note, accept } = {}) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = lastRequestAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    const started = Date.now();
    lastRequestAt = started;
    let response;
    let payload = null;
    try {
      response = await fetch(`${apiUrl}${path}`, {
        method,
        headers: {
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await response.text();
      try {
        payload = text ? JSON.parse(text) : null;
      } catch {
        payload = text;
      }
    } catch (error) {
      record({
        kind: "http",
        method,
        path: pathOnly(path),
        status: 0,
        ms: Date.now() - started,
        ids,
        note: `Error de red: ${error.message}`,
      });
      throw error;
    }
    const entry = {
      kind: "http",
      method,
      path: pathOnly(path),
      status: response.status,
      ms: Date.now() - started,
      ids,
      note,
    };
    if (response.status === 429) {
      const retryAfter = Number(response.headers.get("retry-after") ?? 15);
      record({
        ...entry,
        note: `Limite de peticiones, espera ${retryAfter} s`,
      });
      await sleep((retryAfter + 1) * 1000);
      continue;
    }
    const acceptable = accept ?? [200, 201];
    if (!acceptable.includes(response.status)) {
      const detail =
        typeof payload === "object" && payload ? payload.detail : payload;
      record({ ...entry, note: `Respuesta inesperada: ${detail ?? ""}` });
      const error = new Error(
        `${method} ${pathOnly(path)} respondio ${response.status}`,
      );
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    record(entry);
    return payload;
  }
  throw new Error(`${method} ${pathOnly(path)} sigue limitado por 429`);
}

const probe = async (method, path, options) => {
  try {
    return { ok: true, payload: await call(method, path, options) };
  } catch (error) {
    return { ok: false, error };
  }
};

function laPazToday(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/La_Paz",
  }).format(date);
}

const { Client } = requireFromBackend("pg");
const database = new Client({
  connectionString: process.env.FLOW_DATABASE_URL,
  ssl: settings.databaseSsl
    ? {
        rejectUnauthorized: true,
        ...(settings.databaseCa && {
          ca: settings.databaseCa.replaceAll("\\n", "\n").trim(),
        }),
      }
    : false,
});

const createdBookingIds = new Set(state.context.createdBookingIds ?? []);

async function advanceOwnBooking(title, bookingId, sql, parameters, expected) {
  if (!createdBookingIds.has(bookingId)) {
    throw new Error(
      `Se rechaza modificar la reserva ${bookingId} porque este script no la creo`,
    );
  }
  const result = await database.query(sql, [bookingId, ...parameters]);
  if (result.rowCount !== 1) {
    throw new Error(
      `${title}: se esperaba actualizar 1 fila y se actualizaron ${result.rowCount}`,
    );
  }
  record({
    kind: "sql",
    title,
    ids: { bookingId },
    note: `${sql.replace(/\s+/g, " ").trim()} | ${expected}`,
  });
}

async function login(role, emailKey, passwordKey) {
  if (tokens[role]) return;
  const session = await call("POST", "/auth/login", {
    body: {
      email: process.env[emailKey],
      password: process.env[passwordKey],
    },
    ids: { role },
    note: "Inicio de sesion de la cuenta de prueba",
  });
  tokens[role] = session.accessToken;
}

async function waitForApi() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const attempt = await probe("GET", "/health", {
      note: "Despertar la API",
      accept: [200],
    });
    if (attempt.ok) return;
    await sleep(8000);
  }
  throw new Error("La API no respondio en 120 segundos");
}

async function startBooking(label, daysAhead, route, guideId) {
  const booking = await call("POST", "/bookings", {
    token: tokens.tourist,
    body: {
      routeId: route.routeId,
      guideProfileId: guideId,
      tourDate: laPazToday(daysAhead),
      startTime: settings.startTime,
      peopleCount: settings.peopleCount,
    },
    ids: { flow: label },
    note: `Reserva en la ruta ${route.routeSlug} para ${laPazToday(daysAhead)}`,
  });
  createdBookingIds.add(booking.id);
  state.context.createdBookingIds = [...createdBookingIds];
  record({
    kind: "info",
    title: `Reserva ${label} creada`,
    ids: { bookingId: booking.id, code: booking.code, status: booking.status },
  });
  return booking;
}

async function acceptBooking(bookingId) {
  const accepted = await call(
    "POST",
    `/guides/me/bookings/${bookingId}/accept`,
    {
      token: tokens.guide,
      ids: { bookingId },
      note: "El guia acepta la solicitud",
    },
  );
  return accepted;
}

async function payBooking(label, bookingId) {
  const key = `${label}Payment`;
  let started = state.context[key];
  if (started) {
    record({
      kind: "info",
      title: `Se reutiliza la orden de pago ${label} del estado guardado`,
      ids: { paymentId: started.id },
    });
  } else {
    const created = await call("POST", `/bookings/${bookingId}/payments`, {
      token: tokens.tourist,
      body: { acceptTerms: true },
      ids: { bookingId },
      note: "El turista acepta los terminos y crea la orden de pago",
    });
    started = {
      id: created.id,
      provider: created.provider,
      approveUrl: created.approveUrl,
    };
    state.context[key] = started;
    record({
      kind: "info",
      title: `Orden de pago ${label}`,
      ids: {
        paymentId: created.id,
        provider: created.provider,
        chargedAmount: created.chargedAmount,
        currency: created.chargeCurrency,
      },
    });
  }
  if (started.provider !== "FAKE") {
    console.log("");
    console.log(
      "==============================================================",
    );
    console.log(
      `Apruebe el pago ${label} en el navegador con la cuenta compradora de PayPal sandbox:`,
    );
    console.log(started.approveUrl);
    console.log(
      "==============================================================",
    );
    console.log("");
    record({
      kind: "wait",
      title: `Esperando la aprobacion del comprador (${label})`,
      ids: { paymentId: started.id },
      note: `Se reintentara el cobro cada 15 s hasta ${settings.approvalTimeoutMinutes} min. Si el proceso se interrumpe, reanude con --resume=${statePath}`,
    });
  }
  const deadline = Date.now() + settings.approvalTimeoutMinutes * 60_000;
  for (;;) {
    const attempt = await probe(
      "POST",
      `/bookings/${bookingId}/payments/${started.id}/capture`,
      {
        token: tokens.tourist,
        ids: { bookingId, paymentId: started.id },
        note: "Cobro de la orden aprobada",
        accept: [200],
      },
    );
    if (attempt.ok) return attempt.payload;
    if (started.provider === "FAKE" || Date.now() > deadline) {
      throw attempt.error;
    }
    await sleep(15_000);
  }
}

async function runPhase(name, action) {
  if (state.completed.includes(name)) {
    console.log(`Fase ${name} ya completada, se omite`);
    return;
  }
  record({ kind: "phase", title: name });
  await action();
  state.completed.push(name);
  saveState();
}

function writeMarkdown(failure) {
  const lines = [
    "# Evidencia del flujo completo",
    "",
    `API: ${apiUrl}`,
    `Inicio: ${state.startedAt}`,
    `Resultado: ${failure ? `FALLO (${failure})` : "COMPLETADO"}`,
    "",
    "| Hora (UTC) | Tipo | Detalle | Estado | ms | Identificadores |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const item of evidence) {
    const detail =
      item.kind === "http"
        ? `${item.method} ${item.path}${item.note ? ` (${item.note})` : ""}`
        : `${item.title ?? ""}${item.note ? ` (${item.note})` : ""}`;
    lines.push(
      `| ${item.at} | ${item.kind} | ${detail.replaceAll("|", "/")} | ${item.status ?? ""} | ${item.ms ?? ""} | ${item.ids ? `\`${JSON.stringify(item.ids).replaceAll("|", "/")}\`` : ""} |`,
    );
  }
  writeFileSync(markdownPath, `${lines.join("\n")}\n`);
}

async function main() {
  await database.connect();
  record({
    kind: "info",
    title: "Conexion a la base de datos establecida",
    note: "Solo se actualizaran reservas creadas por este script",
  });
  await waitForApi();

  await login("tourist", "FLOW_TOURIST_EMAIL", "FLOW_TOURIST_PASSWORD");
  await login("guide", "FLOW_GUIDE_EMAIL", "FLOW_GUIDE_PASSWORD");
  await login("admin", "FLOW_ADMIN_EMAIL", "FLOW_ADMIN_PASSWORD");

  const guide = await call("GET", "/guides/me", {
    token: tokens.guide,
    note: "Perfil del guia de prueba",
  });
  const approvedRoutes = guide.routes.filter(
    (route) => route.status === "APPROVED",
  );
  const route = settings.routeSlug
    ? approvedRoutes.find((item) => item.routeSlug === settings.routeSlug)
    : approvedRoutes[0];
  if (!route) {
    throw new Error("El guia de prueba no tiene una ruta aprobada");
  }
  record({
    kind: "info",
    title: "Ruta elegida",
    ids: { guideProfileId: guide.id, routeSlug: route.routeSlug },
  });

  await runPhase("Flujo A: solicitud y aceptacion", async () => {
    const booking = await startBooking(
      "A",
      settings.daysAheadCompleted,
      route,
      guide.id,
    );
    state.context.bookingA = booking.id;
    await acceptBooking(booking.id);
  });

  await runPhase("Flujo A: pago", async () => {
    const bookingId = state.context.bookingA;
    await payBooking("A", bookingId);
    const confirmed = await call("GET", `/bookings/${bookingId}`, {
      token: tokens.tourist,
      ids: { bookingId },
      note: "Estado tras el pago",
    });
    record({
      kind: "info",
      title: "Reserva A pagada",
      ids: { status: confirmed.status },
    });
  });

  await runPhase("Flujo A: adelantar fecha e iniciar el tour", async () => {
    const bookingId = state.context.bookingA;
    await advanceOwnBooking(
      "Adelantar la reserva A para que el tour ya haya empezado",
      bookingId,
      `UPDATE bookings
         SET tour_date = ((now() AT TIME ZONE 'America/La_Paz')::date - 4),
             start_time = $2::time,
             ends_at = now() - interval '1 hour'
       WHERE id = $1 AND status = 'CONFIRMED'`,
      [settings.startTime],
      "tour_date = hoy - 4 dias, ends_at = hace 1 hora",
    );
    await call("POST", `/guides/me/bookings/${bookingId}/start`, {
      token: tokens.guide,
      body: {},
      ids: { bookingId },
      note: "El guia marca el inicio del tour",
      accept: [200],
    });
    await call("POST", `/bookings/${bookingId}/start`, {
      token: tokens.tourist,
      ids: { bookingId },
      note: "El turista confirma el inicio del tour",
      accept: [200],
    });
    await advanceOwnBooking(
      "Mover el fin del tour mas de 72 horas atras para liquidar",
      bookingId,
      `UPDATE bookings
         SET ends_at = now() - interval '73 hours'
       WHERE id = $1 AND status = 'IN_PROGRESS'`,
      [],
      "ends_at = hace 73 horas",
    );
  });

  await runPhase("Flujo A: finalizacion automatica del tour", async () => {
    const bookingId = state.context.bookingA;
    record({
      kind: "wait",
      title: "Esperando la tarea programada booking-completion",
      note: "La API la ejecuta cada 5 minutos. No existe un endpoint para forzarla",
    });
    const deadline = Date.now() + settings.completionTimeoutMinutes * 60_000;
    for (;;) {
      const current = await call("GET", `/bookings/${bookingId}`, {
        token: tokens.tourist,
        ids: { bookingId },
        note: "Consulta del estado",
      });
      if (current.status === "COMPLETED") break;
      if (Date.now() > deadline) {
        throw new Error(
          `La reserva sigue en ${current.status} tras ${settings.completionTimeoutMinutes} min`,
        );
      }
      await sleep(20_000);
    }
  });

  await runPhase("Flujo A: liquidacion", async () => {
    const bookingId = state.context.bookingA;
    const pending = await call(
      "GET",
      "/admin/payouts?status=PENDING&limit=100",
      { token: tokens.admin, note: "Liquidaciones pendientes" },
    );
    const payout = pending.data.find((item) => item.bookingId === bookingId);
    if (!payout) throw new Error("No aparece la liquidacion de la reserva A");
    record({
      kind: "info",
      title: "Liquidacion creada",
      ids: {
        payoutId: payout.id,
        stage: payout.stage,
        grossAmount: payout.grossAmount,
        commissionAmount: payout.commissionAmount,
        netAmount: payout.netAmount,
      },
    });
    const paid = await call("PATCH", `/admin/payouts/${payout.id}/paid`, {
      token: tokens.admin,
      ids: { payoutId: payout.id, bookingId },
      note: "El administrador marca la liquidacion como pagada",
      accept: [200],
    });
    const mine = await call("GET", "/guides/me/payouts?limit=100", {
      token: tokens.guide,
      note: "El guia ve su liquidacion",
    });
    const visible = mine.data.find((item) => item.bookingId === bookingId);
    record({
      kind: "info",
      title: "Liquidacion visible para el guia",
      ids: {
        status: visible?.status ?? paid.status,
        netAmount: paid.netAmount,
      },
    });
  });

  await runPhase("Flujo B: solicitud y aceptacion", async () => {
    const booking = await startBooking(
      "B",
      settings.daysAheadRefunded,
      route,
      guide.id,
    );
    state.context.bookingB = booking.id;
    await acceptBooking(booking.id);
  });

  await runPhase("Flujo B: pago, cancelacion y reembolso", async () => {
    const booking = { id: state.context.bookingB };
    await payBooking("B", booking.id);
    const preview = await call(
      "GET",
      `/bookings/${booking.id}/cancellation-preview`,
      {
        token: tokens.tourist,
        ids: { bookingId: booking.id },
        note: "Vista previa del reembolso",
      },
    );
    record({
      kind: "info",
      title: "Vista previa de cancelacion",
      ids: {
        refundPercent: preview.refundPercent,
        refundAmount: preview.refundAmount,
      },
    });
    const cancelled = await call("POST", `/bookings/${booking.id}/cancel`, {
      token: tokens.tourist,
      body: { reason: "Cancelacion de prueba del flujo de evidencia" },
      ids: { bookingId: booking.id },
      note: "El turista cancela con mas de 7 dias de anticipacion",
      accept: [200],
    });
    record({
      kind: "info",
      title: "Cancelacion realizada",
      ids: {
        bookingStatus: cancelled.booking.status,
        refundStatus: cancelled.refund?.status,
        refundAmount: cancelled.refund?.amount,
        currency: cancelled.refund?.currency,
      },
    });
    const payments = await call("GET", `/bookings/${booking.id}/payments`, {
      token: tokens.tourist,
      ids: { bookingId: booking.id },
      note: "Estado final del pago",
    });
    record({
      kind: "info",
      title: "Pago de la reserva B",
      ids: { paymentStatus: payments[0]?.status },
    });
  });
}

let failure = "";
try {
  await main();
  record({ kind: "info", title: "Flujo completo terminado sin errores" });
} catch (error) {
  failure = error.message;
  record({ kind: "info", title: "Flujo interrumpido", note: failure });
  process.exitCode = 1;
} finally {
  writeMarkdown(failure);
  saveState();
  await database.end().catch(() => undefined);
  console.log(`Evidencia: ${markdownPath}`);
}
