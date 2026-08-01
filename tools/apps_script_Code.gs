const SHEETS = Object.freeze({
  PARTICIPANTS: 'PARTICIPANTES',
  CHECKPOINTS: 'CHECKPOINTS',
  EVENTS: 'EVENTOS',
});
const PARTICIPANT_CREATION_ID_COLUMN = 6;

function doGet(e) {
  const callback = String(e && e.parameter && e.parameter.callback || '');
  if (callback && !/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback)) {
    return ContentService.createTextOutput('Callback inválido.');
  }

  try {
    const action = String(e && e.parameter && e.parameter.action || 'health');
    const payload = JSON.parse(String(e && e.parameter && e.parameter.payload || '{}'));
    const routes = {
      createStudent: createStudent_,
      registerCheckpoint: registerCheckpoint_,
      getMetrics: getMetrics_,
      health: health_,
    };
    if (!routes[action]) throw new Error('Ação não permitida');
    return output_(callback, { ok: true, result: routes[action](payload) });
  } catch (error) {
    return output_(callback, {
      ok: false,
      error: error && error.message ? error.message : 'Falha no servidor',
    });
  }
}

function createStudent_(payload) {
  requireFields_(payload, ['trailId', 'version', 'creationId']);
  if (!isUuid_(payload.creationId)) throw new Error('creationId inválido');
  const trailId = safeText_(payload.trailId, 'trailId', 100);

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = sheet_(SHEETS.PARTICIPANTS);
    const lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      const creationIds = sheet.getRange(2, PARTICIPANT_CREATION_ID_COLUMN, lastRow - 1, 1).getDisplayValues();
      for (let index = 0; index < creationIds.length; index += 1) {
        if (creationIds[index][0] === String(payload.creationId)) {
          return { studentId: 'A' + String(index + 1).padStart(2, '0'), duplicate: true };
        }
      }
    }

    const studentId = 'A' + String(lastRow).padStart(2, '0');
    const now = new Date();
    sheet.appendRow([
      studentId,
      trailId,
      Number(payload.version),
      now,
      true,
      String(payload.creationId),
    ]);
    return { studentId: studentId, createdAtServer: now.toISOString() };
  } finally {
    lock.releaseLock();
  }
}

function registerCheckpoint_(payload) {
  requireFields_(payload, [
    'eventId', 'trailId', 'version', 'studentId', 'checkpointId', 'occurredAtClient',
  ]);
  if (!isUuid_(payload.eventId)) throw new Error('eventId inválido');
  if (!/^A\d{2,}$/.test(String(payload.studentId))) throw new Error('studentId inválido');
  const trailId = safeText_(payload.trailId, 'trailId', 100);
  const checkpointId = safeText_(payload.checkpointId, 'checkpointId', 200);

  const receivedAt = new Date();
  const occurredAt = new Date(String(payload.occurredAtClient));
  if (Number.isNaN(occurredAt.getTime())) throw new Error('occurredAtClient inválido');

  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    const cache = CacheService.getScriptCache();
    const cacheKey = 'evento:' + String(payload.eventId);
    if (cache.get(cacheKey)) return { accepted: true, duplicate: true };
    sheet_(SHEETS.EVENTS).appendRow([
      String(payload.eventId),
      trailId,
      Number(payload.version),
      String(payload.studentId),
      checkpointId,
      occurredAt,
      Number(payload.clientTimezoneOffsetMinutes || 0),
      receivedAt,
    ]);
    cache.put(cacheKey, '1', 21600);
  } finally {
    lock.releaseLock();
  }

  return { accepted: true, receivedAtServer: receivedAt.toISOString() };
}

function getMetrics_(payload) {
  requireFields_(payload, ['trailId', 'version']);
  const sheet = sheet_(SHEETS.CHECKPOINTS);
  const lastRow = sheet.getLastRow();
  const metrics = {};
  if (lastRow < 2) return { metrics: metrics };

  const rows = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
  rows.forEach(function (row) {
    if (row[0] && row[4] !== false) {
      metrics[String(row[0])] = {
        completedStudents: Number(row[5] || 0),
        collectivePercentage: Math.round(Number(row[6] || 0) * 100),
      };
    }
  });
  return { metrics: metrics };
}

function health_() {
  return { ok: true, serverTime: new Date().toISOString() };
}

function requireFields_(payload, fields) {
  if (!payload || typeof payload !== 'object') throw new Error('Requisição inválida');
  fields.forEach(function (field) {
    if (payload[field] === undefined || payload[field] === null || payload[field] === '') {
      throw new Error('Campo obrigatório ausente: ' + field);
    }
  });
}

function safeText_(value, field, maxLength) {
  const text = String(value);
  if (text.length > maxLength) throw new Error(field + ' excede o tamanho permitido');
  if (/^\s*[=+\-@]/.test(text)) throw new Error(field + ' contém prefixo não permitido');
  return text;
}

function sheet_(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) throw new Error('Aba obrigatória ausente: ' + name);
  return sheet;
}

function output_(callback, value) {
  const json = JSON.stringify(value);
  if (callback) {
    return ContentService.createTextOutput(callback + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function isUuid_(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value));
}
