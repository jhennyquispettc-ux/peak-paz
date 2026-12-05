import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = (
  __ENV.BASE_URL || "https://peak-paz-api.onrender.com/api"
).replace(/\/+$/, "");
const RATE_PER_SECOND = Number(__ENV.RATE || 1);
const DURATION_SECONDS = Number(__ENV.DURATION || 60);
const P95_LIMIT_MS = Number(__ENV.P95_MS || 1500);
const FAILURE_LIMIT = Number(__ENV.FAILURE_RATE || 0.01);
const SUMMARY_DIRECTORY = __ENV.SUMMARY_DIR || ".";

const ENDPOINTS = ["catalog", "detail", "itinerary", "departures"];

export const options = {
  scenarios: {
    public_endpoints: {
      executor: "constant-arrival-rate",
      rate: Math.max(1, Math.round(RATE_PER_SECOND * 10)),
      timeUnit: "10s",
      duration: `${DURATION_SECONDS}s`,
      preAllocatedVUs: 5,
      maxVUs: 20,
    },
  },
  thresholds: {
    http_req_failed: [`rate<${FAILURE_LIMIT}`],
    "http_req_duration{scenario:public_endpoints}": [`p(95)<${P95_LIMIT_MS}`],
    checks: [`rate>${1 - FAILURE_LIMIT}`],
    "http_req_duration{endpoint:catalog}": ["max>=0"],
    "http_req_duration{endpoint:detail}": ["max>=0"],
    "http_req_duration{endpoint:itinerary}": ["max>=0"],
    "http_req_duration{endpoint:departures}": ["max>=0"],
  },
  summaryTrendStats: ["avg", "min", "med", "p(90)", "p(95)", "p(99)", "max"],
};

export function setup() {
  let awake = false;
  for (let attempt = 1; attempt <= 18 && !awake; attempt++) {
    const response = http.get(`${BASE_URL}/health`, {
      timeout: "30s",
      tags: { endpoint: "warmup" },
    });
    awake = response.status === 200;
    if (!awake) sleep(5);
  }
  if (!awake)
    throw new Error("La API no despertó en el tiempo de calentamiento");

  const catalog = http.get(`${BASE_URL}/routes?limit=100`, {
    timeout: "30s",
    tags: { endpoint: "warmup" },
  });
  const routes = catalog.json("data") || [];
  if (routes.length === 0)
    throw new Error("El catálogo no tiene rutas publicadas");
  return { slug: routes[0].slug };
}

export default function (data) {
  const endpoint = ENDPOINTS[__ITER % ENDPOINTS.length];
  const paths = {
    catalog: "/routes?limit=100",
    detail: `/routes/${data.slug}`,
    itinerary: `/routes/${data.slug}/itinerary`,
    departures: `/departures?routeSlug=${data.slug}`,
  };
  const response = http.get(`${BASE_URL}${paths[endpoint]}`, {
    tags: { endpoint },
    timeout: "30s",
  });
  check(response, {
    "status 200": (result) => result.status === 200,
  });
}

function metricRow(name, metric) {
  const values = metric ? metric.values : {};
  const round = (value) => (value === undefined ? "-" : value.toFixed(1));
  return `| ${name} | ${round(values.avg)} | ${round(values.med)} | ${round(values["p(95)"])} | ${round(values["p(99)"])} | ${round(values.max)} |`;
}

export function handleSummary(data) {
  const metrics = data.metrics;
  const requests = metrics.http_reqs ? metrics.http_reqs.values.count : 0;
  const failed = metrics.http_req_failed
    ? metrics.http_req_failed.values.rate
    : 0;
  const passed = Object.values(metrics).every(
    (metric) =>
      !metric.thresholds ||
      Object.values(metric.thresholds).every((threshold) => threshold.ok),
  );
  const lines = [
    "| Dato | Valor |",
    "| --- | --- |",
    `| API | ${BASE_URL} |`,
    `| Tasa pedida | ${RATE_PER_SECOND} peticiones por segundo |`,
    `| Duración | ${DURATION_SECONDS} s |`,
    `| Peticiones totales | ${requests} |`,
    `| Peticiones fallidas | ${(failed * 100).toFixed(2)} % |`,
    `| Umbral p95 | ${P95_LIMIT_MS} ms |`,
    `| Resultado | ${passed ? "APROBADO" : "NO APROBADO"} |`,
    "",
    "| Endpoint | Media (ms) | Mediana (ms) | p95 (ms) | p99 (ms) | Máximo (ms) |",
    "| --- | --- | --- | --- | --- | --- |",
    metricRow("Todos", metrics["http_req_duration{scenario:public_endpoints}"]),
    ...ENDPOINTS.map((endpoint) =>
      metricRow(endpoint, metrics[`http_req_duration{endpoint:${endpoint}}`]),
    ),
    "",
  ];
  return {
    [`${SUMMARY_DIRECTORY}/k6-summary.json`]: JSON.stringify(data, null, 2),
    [`${SUMMARY_DIRECTORY}/k6-summary.md`]: lines.join("\n"),
  };
}
