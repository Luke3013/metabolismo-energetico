const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function nextMockStudentId() {
  const key = "goalTrail:mockStudentSequence";
  const next = Number(localStorage.getItem(key) || "0") + 1;
  localStorage.setItem(key, String(next));
  return `A${String(next).padStart(2, "0")}`;
}

export async function createStudent(config, creationId) {
  if (!config.appsScriptUrl) {
    await wait(350);
    return { studentId: nextMockStudentId() };
  }
  const payload = {
    trailId: config.trilhaId,
    version: config.versao,
    creationId,
  };
  try {
    return await apiCall(config, "createStudent", payload, 35000);
  } catch (firstError) {
    await wait(1200);
    try {
      return await apiCall(config, "createStudent", payload, 35000);
    } catch {
      throw firstError;
    }
  }
}

export async function registerCheckpoint(config, event) {
  if (!navigator.onLine) throw new Error("offline");
  if (!config.appsScriptUrl) {
    await wait(450);
    const seed = [...event.checkpointId].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return { ok: true, collectivePercentage: Math.min(92, 18 + (seed % 67)) };
  }
  try {
    return await apiCall(config, "registerCheckpoint", event, 35000);
  } catch (firstError) {
    await wait(1200);
    try {
      return await apiCall(config, "registerCheckpoint", event, 35000);
    } catch {
      throw firstError;
    }
  }
}

export async function getMetrics(config) {
  if (!config.appsScriptUrl) return { metrics: {} };
  return apiCall(config, "getMetrics", {
    trailId: config.trilhaId,
    version: config.versao,
  }, 35000);
}

async function apiCall(config, action, payload, timeoutMilliseconds = 15000) {
  return new Promise((resolve, reject) => {
    const callbackName = `goalTrailCallback_${createRequestId()}`;
    const query = new URLSearchParams({
      action,
      payload: JSON.stringify(payload),
      request: createRequestId(),
      callback: callbackName,
    });
    const script = document.createElement("script");
    const cleanup = () => {
      window.clearTimeout(timeout);
      script.remove();
      delete window[callbackName];
    };
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("O servidor não respondeu a tempo"));
    }, timeoutMilliseconds);

    window[callbackName] = (body) => {
      cleanup();
      if (!body || body.ok !== true) {
        reject(new Error(body?.error || "Resposta inválida do servidor"));
        return;
      }
      resolve(body.result);
    };
    script.onerror = () => {
      cleanup();
      reject(new Error("Não foi possível acessar o Apps Script"));
    };
    script.src = `${config.appsScriptUrl}?${query}`;
    document.head.appendChild(script);
  });
}

function createRequestId() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
