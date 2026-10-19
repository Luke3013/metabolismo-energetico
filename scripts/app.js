import { createStudent, getMetrics, registerCheckpoint } from "./api.js?v=20260728-5";
import { loadState, saveState } from "./storage.js?v=20260728-5";

let trail;
let state;
let currentPage = 0;
let syncRetryTimer;
let syncInProgress = false;

const app = document.querySelector("#app");
const title = document.querySelector("#trail-title");
const studentBadge = document.querySelector("#student-id");
const progressBar = document.querySelector("#progress-bar");
const progressTrack = document.querySelector(".progress-track");
const progressLabel = document.querySelector("#progress-label");
const toast = document.querySelector("#toast");

function hasBackend() { return Boolean(trail?.config?.appsScriptUrl); }

function allPages() {
  return [
    ...trail.objetivos.map((objective) => ({ type: "objective", ...objective })),
    { type: "final", ...trail.finalizacao },
  ];
}

function tasksFor(page) {
  if (page.type === "final") {
    return page.acoes.map((action) => ({
      id: `finalizacao.${action.id}`,
      type: "Ação final",
      title: action.titulo,
      body: action.instrucao,
      link: action.link,
      image: action.imagem,
      imageAlt: action.imagemAlt,
      caption: action.legenda,
    }));
  }
  const readings = page.leituras ?? (page.leitura ? [page.leitura] : []);
  if (Array.isArray(page.atividades)) {
    let readingIndex = 0;
    return page.atividades.map((activity, index) => {
      if (activity.categoria === "leitura") {
        readingIndex += 1;
        return {
          id: readingIndex === 1 ? `${page.id}.leitura` : `${page.id}.leitura.${readingIndex}`,
          type: readings.length === 1 ? "Leitura" : `Leitura ${readingIndex} de ${readings.length}`,
          title: "Faça a leitura",
          body: activity.orientacao,
          content: activity.conteudo,
          image: activity.imagem,
          imageAlt: activity.imagemAlt,
          caption: activity.legenda,
        };
      }
      return {
        id: `${page.id}.pergunta.${activity.id}`,
        type: `Pergunta ${activity.numero ?? index + 1}`,
        title: "Responda no caderno",
        body: activity.enunciado,
        image: activity.imagem,
        imageAlt: activity.imagemAlt,
        caption: activity.legenda,
      };
    });
  }
  return [
    ...readings.map((reading, index) => ({
      id: index === 0 ? `${page.id}.leitura` : `${page.id}.leitura.${index + 1}`,
      type: readings.length === 1 ? "Leitura" : `Leitura ${index + 1} de ${readings.length}`,
      title: "Faça a leitura",
      body: reading.orientacao,
      content: reading.conteudo,
      image: reading.imagem,
      imageAlt: reading.imagemAlt,
      caption: reading.legenda,
    })),
    ...page.perguntas.map((question, index) => ({
      id: `${page.id}.pergunta.${question.id}`,
      type: `Pergunta ${question.numero ?? index + 1}`,
      title: "Responda no caderno",
      body: question.enunciado,
      image: question.imagem,
      imageAlt: question.imagemAlt,
      caption: question.legenda,
    })),
  ];
}

function allTasks() { return allPages().flatMap(tasksFor); }
function isComplete(id) { return Boolean(state.completed[id]); }

function updateProgress() {
  const tasks = allTasks();
  const completed = tasks.filter((task) => isComplete(task.id)).length;
  const percentage = Math.round((completed / tasks.length) * 100);
  progressBar.style.width = `${percentage}%`;
  progressLabel.textContent = `${percentage}%`;
  progressTrack.setAttribute("aria-valuenow", String(percentage));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function createEventId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
}

function setupConfirmationControl(button) {
  const knob = button.querySelector(".confirm-control__knob");
  let startX = 0;
  let dragging = false;
  let completedByDrag = false;

  const reset = () => {
    knob.style.transform = "";
    button.style.setProperty("--drag-progress", "0");
  };

  button.addEventListener("pointerdown", (event) => {
    if (button.disabled) return;
    dragging = true;
    completedByDrag = false;
    startX = event.clientX;
    button.setPointerCapture?.(event.pointerId);
  });

  button.addEventListener("pointermove", (event) => {
    if (!dragging || button.disabled) return;
    const maximum = Math.max(1, button.clientWidth - knob.offsetWidth - 12);
    const distance = Math.max(0, Math.min(maximum, event.clientX - startX));
    const progress = distance / maximum;
    knob.style.transform = `translateX(${distance}px)`;
    button.style.setProperty("--drag-progress", progress.toFixed(3));
    if (progress >= 0.78) {
      dragging = false;
      completedByDrag = true;
      completeTask(button.dataset.confirm);
    }
  });

  const finishDrag = () => {
    if (!dragging) return;
    dragging = false;
    reset();
  };
  button.addEventListener("pointerup", finishDrag);
  button.addEventListener("pointercancel", finishDrag);

  button.addEventListener("click", (event) => {
    if (completedByDrag) {
      completedByDrag = false;
      event.preventDefault();
      return;
    }
    completeTask(button.dataset.confirm);
  });
}

function collectiveFor(task) {
  const knownPercentage = state.metrics?.[task.id]?.collectivePercentage
    ?? state.completed[task.id]?.collectivePercentage;
  if (knownPercentage !== undefined) return knownPercentage;
  if (trail.config.appsScriptUrl) return 0;
  return 12 + ([...task.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 48);
}

function escapeHtml(value) {
  const characters = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, (character) => characters[character]);
}

function mediaTemplate(item) {
  if (!item.image && !item.imagem) return "";
  const source = item.image ?? item.imagem;
  const alt = item.imageAlt ?? item.imagemAlt ?? "";
  const caption = item.caption ?? item.legenda;
  return `
    <figure class="content-media">
      <img src="${escapeHtml(source)}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" />
      ${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ""}
    </figure>`;
}

function taskTemplate(task) {
  const complete = isComplete(task.id);
  const pending = state.completed[task.id]?.pending;
  return `
    <article class="task" data-task="${task.id}">
      <p class="task__type">${task.type}</p>
      <h2>${task.title}</h2>
      <p>${task.body}</p>
      ${task.content ? `<p class="reading-text">${task.content}</p>` : ""}
      ${mediaTemplate(task)}
      ${task.link ? `<p><a href="${task.link}" target="_blank" rel="noopener">Abrir recurso</a></p>` : ""}
      ${hasBackend() ? `<div class="collective"><span>Progresso da turma</span><strong>${collectiveFor(task)}% já concluiu</strong></div>` : ""}
      <button class="confirm-control ${complete ? "is-complete" : ""} ${pending ? "is-pending" : ""}" data-confirm="${task.id}" ${complete ? "disabled" : ""} aria-label="${complete ? "Tarefa concluída" : "Deslize ou toque para concluir"}">
        <span class="confirm-control__knob" aria-hidden="true">${complete ? "✓" : "→"}</span>
        <span class="confirm-control__label">${complete ? (pending ? "Enviando..." : "Concluído") : "Deslize para concluir"}</span>
      </button>
      ${pending ? `<p class="sync-note">Enviando seu checkpoint. Se estiver sem internet, o registro será concluído quando a conexão voltar.</p>` : ""}
    </article>`;
}

function render() {
  const pages = allPages();
  const page = pages[currentPage];
  const tasks = tasksFor(page);
  const firstPending = tasks.findIndex((task) => !isComplete(task.id));
  const visibleCount = firstPending === -1 ? tasks.length : firstPending + 1;
  const visibleTasks = tasks.slice(0, visibleCount);
  const pageComplete = tasks.every((task) => isComplete(task.id));
  const finalComplete = page.type === "final" && pageComplete;

  app.innerHTML = `
    <section class="page-card">
      <p class="page-index">${page.type === "final" ? "Finalização" : `Objetivo ${currentPage + 1} de ${trail.objetivos.length}`}</p>
      <h1>${page.titulo}</h1>
      <p class="goal">${page.type === "final" ? page.mensagem : page.meta}</p>
      ${mediaTemplate(page)}
      <div class="task-list">${visibleTasks.map(taskTemplate).join("")}</div>
      ${finalComplete ? `<div class="completion"><strong>Trilha concluída!</strong><span>${hasBackend() ? "Seus checkpoints foram registrados." : "Seu progresso ficou salvo somente neste dispositivo."} Você pode voltar para consultar as etapas.</span></div>` : ""}
      <nav class="page-nav" aria-label="Navegação entre objetivos">
        ${currentPage > 0 ? `<button class="nav-button nav-button--previous" data-previous><span aria-hidden="true">←</span><span>Anterior</span></button>` : `<span></span>`}
        ${pageComplete && !finalComplete ? `<button class="nav-button nav-button--next" data-next><span>Próximo</span><span aria-hidden="true">→</span></button>` : ""}
      </nav>
    </section>`;

  app.querySelectorAll("[data-confirm]").forEach((button) => {
    setupConfirmationControl(button);
  });
  app.querySelector("[data-previous]")?.addEventListener("click", () => {
    currentPage -= 1;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  app.querySelector("[data-next]")?.addEventListener("click", () => {
    currentPage += 1;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  updateProgress();
}

async function completeTask(taskId) {
  if (isComplete(taskId)) return;
  if (!hasBackend()) {
    state.completed[taskId] = { pending: false, occurredAtClient: new Date().toISOString() };
    persist();
    render();
    showToast("Etapa concluída");
    return;
  }
  const event = {
    eventId: createEventId(),
    trailId: trail.config.trilhaId,
    version: trail.config.versao,
    studentId: state.studentId,
    checkpointId: taskId,
    occurredAtClient: new Date().toISOString(),
    clientTimezoneOffsetMinutes: -new Date().getTimezoneOffset(),
  };
  state.completed[taskId] = { pending: true, occurredAtClient: event.occurredAtClient };
  state.pending.push(event);
  persist();
  render();
  showToast("Checkpoint concluído");
  await syncPending();
}

function persist() { saveState(trail.config.trilhaId, trail.config.versao, state, trail.config.appsScriptUrl || "mock"); }

async function syncPending() {
  if (!hasBackend() || !navigator.onLine || !state.pending.length || syncInProgress) return;
  syncInProgress = true;
  let failed = false;
  try {
    for (const event of [...state.pending]) {
      await registerCheckpoint(trail.config, event);
      state.completed[event.checkpointId] = {
        ...state.completed[event.checkpointId], pending: false,
      };
      state.pending = state.pending.filter((item) => item.eventId !== event.eventId);
      persist();
      render();
    }
    if (trail.config.appsScriptUrl) {
      const serverMetrics = await getMetrics(trail.config);
      state.metrics = serverMetrics.metrics;
      persist();
      render();
    }
  } catch {
    failed = true;
  } finally {
    syncInProgress = false;
    window.clearTimeout(syncRetryTimer);
    if (state.pending.length) {
      syncRetryTimer = window.setTimeout(syncPending, failed ? 10000 : 250);
    }
  }
}

async function start() {
  try {
    const response = await fetch("trilha.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Não foi possível carregar a trilha.");
    trail = await response.json();
    title.textContent = trail.titulo;
    document.title = trail.titulo;
    state = loadState(trail.config.trilhaId, trail.config.versao, trail.config.appsScriptUrl || "mock");
    if (hasBackend() && !state.studentId) {
      if (!navigator.onLine) throw new Error("Conecte-se à internet para iniciar a trilha.");
      state.registrationId = state.registrationId || createEventId();
      persist();
      state.studentId = (await createStudent(trail.config, state.registrationId)).studentId;
      persist();
    }
    if (hasBackend()) {
      studentBadge.textContent = state.studentId;
    } else {
      studentBadge.textContent = "LOCAL";
      studentBadge.setAttribute("aria-label", "Progresso salvo somente neste dispositivo");
      studentBadge.title = "Progresso salvo somente neste dispositivo";
    }

    const selectCurrentPage = () => {
      const pages = allPages();
      const pendingPage = pages.findIndex((page) => tasksFor(page).some((task) => !isComplete(task.id)));
      currentPage = pendingPage === -1 ? pages.length - 1 : pendingPage;
    };

    selectCurrentPage();
    render();

    if (trail.config.appsScriptUrl && navigator.onLine) {
      try {
        const serverMetrics = await getMetrics(trail.config);
        state.metrics = serverMetrics.metrics;
        persist();
        render();
      } catch {
        showToast("Trilha aberta · percentuais serão atualizados depois");
      }
    }
    await syncPending();
  } catch (error) {
    app.innerHTML = `<section class="loading-card"><strong>Não foi possível iniciar.</strong><p>${error.message}</p></section>`;
  }
}

window.addEventListener("online", syncPending);
start();
