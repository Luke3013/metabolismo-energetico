import { randomUUID } from "node:crypto";

const [baseUrl, rawCount = "20"] = process.argv.slice(2);
const count = Number(rawCount);

if (!baseUrl || !baseUrl.startsWith("https://script.google.com/macros/s/")) {
  throw new Error("Informe a URL /exec da implantação.");
}
if (!Number.isInteger(count) || count < 1 || count > 100) {
  throw new Error("A quantidade deve ser um inteiro entre 1 e 100.");
}

async function send(index) {
  const payload = {
    eventId: randomUUID(),
    trailId: "energia_e_transformacoes",
    version: 1,
    studentId: `A${String(index).padStart(2, "0")}`,
    checkpointId: "teste_carga",
    occurredAtClient: new Date().toISOString(),
    clientTimezoneOffsetMinutes: 180,
  };
  const query = new URLSearchParams({
    action: "registerCheckpoint",
    payload: JSON.stringify(payload),
    request: `load-${index}-${Date.now()}`,
  });
  const startedAt = Date.now();
  try {
    const response = await fetch(`${baseUrl}?${query}`, { redirect: "follow" });
    const body = await response.text();
    return {
      request: index,
      ok: response.ok && body.includes('"accepted":true'),
      status: response.status,
      milliseconds: Date.now() - startedAt,
      response: body.slice(0, 160),
    };
  } catch (error) {
    return {
      request: index,
      ok: false,
      status: 0,
      milliseconds: Date.now() - startedAt,
      response: error.message,
    };
  }
}

const results = await Promise.all(
  Array.from({ length: count }, (_, index) => send(index + 1)),
);
const successful = results.filter((result) => result.ok);
const times = successful.map((result) => result.milliseconds).sort((a, b) => a - b);
const percentile = (fraction) => times[Math.min(times.length - 1, Math.ceil(times.length * fraction) - 1)];

console.table(results.map(({ response, ...result }) => result));
console.log(JSON.stringify({
  success: successful.length,
  failed: results.length - successful.length,
  minMilliseconds: times[0] ?? null,
  averageMilliseconds: successful.length
    ? Math.round(times.reduce((total, value) => total + value, 0) / successful.length)
    : null,
  p95Milliseconds: successful.length ? percentile(0.95) : null,
  maxMilliseconds: times.at(-1) ?? null,
}, null, 2));

const failures = results.filter((result) => !result.ok);
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exitCode = 1;
}
