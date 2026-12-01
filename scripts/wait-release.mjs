const [url, release] = process.argv.slice(2);
const deadline = Date.now() + Number(process.env.WAIT_MINUTES ?? 12) * 60_000;
let last = 'sin respuesta';
while (Date.now() < deadline) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    const current = response.headers.get('x-release') ?? 'desconocida';
    last = `HTTP ${response.status}, versión ${current}`;
    if (response.ok && current === release) {
      console.log(`${url}: ${last}`);
      process.exit(0);
    }
  } catch (error) {
    last = error.message;
  }
  console.log(last);
  await new Promise((resolve) => setTimeout(resolve, 10_000));
}
console.error(`${url} no publicó la versión ${release}. Último estado: ${last}`);
process.exit(1);
