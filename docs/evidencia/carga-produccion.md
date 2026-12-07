# Prueba de carga en el sistema publicado

Ejecución del workflow load-test.yml del 06/12/2026: https://github.com/jhennyquispettc-ux/peak-paz/actions/runs/47733966334

| Dato | Valor |
| --- | --- |
| API | https://peak-paz-api.onrender.com/api |
| Tasa pedida | 1 peticiones por segundo |
| Duración | 60 s |
| Peticiones totales | 62 |
| Peticiones fallidas | 0.00 % |
| Umbral p95 | 1500 ms |
| Resultado | APROBADO |

| Endpoint | Media (ms) | Mediana (ms) | p95 (ms) | p99 (ms) | Máximo (ms) |
| --- | --- | --- | --- | --- | --- |
| Todos | 186.6 | 81.7 | 951.6 | 1802.7 | 1859.7 |
| catalog | 78.9 | 70.0 | 117.5 | 145.6 | 152.7 |
| detail | 428.5 | 82.0 | 1792.1 | 1846.2 | 1859.7 |
| itinerary | 90.4 | 87.7 | 146.1 | 149.8 | 150.7 |
| departures | 148.5 | 90.4 | 368.5 | 834.3 | 950.8 |
