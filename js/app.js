// ============================================================================
// CONFIGURACIÓN — Pegá acá los 2 datos de tu proyecto de Supabase
// (Project Settings -> API / API Keys -> Project URL y Publishable key o anon public)
// ============================================================================
const CLUB_NAME = "Premios Kaos Cine Klub";
const LOGO_URL = "assets/logo.png";

const SUPABASE_URL = "https://zspnycolovmzyxkalbfk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_EQC73WLTbWXGtm0aeizP5g_KgEwjzud";

const FASE1_CANTIDAD_CATEGORIAS = 12;
const FASE2_NOMINADOS_POR_CAT = 3;
const SUSPENSE_MS = 5000;
const FALLBACK_POLL_MS = 10000;

// Datos demo locales (solo se usan si todavía no completaste SUPABASE_URL)
const DEMO_INTEGRANTES = [
  { id: "lali", nombre: "Lali", codigo: "LALI14" },
  { id: "juanfra", nombre: "Juanfra", codigo: "JUAN37" },
  { id: "juliana", nombre: "Juliana", codigo: "JULIA52" },
  { id: "julian", nombre: "Julian", codigo: "JULI89" },
  { id: "meme", nombre: "Memé", codigo: "MEME23" },
  { id: "munir", nombre: "Munir", codigo: "MUNI64" },
  { id: "korla", nombre: "Korla", codigo: "KORL41" },
  { id: "coco", nombre: "Coco", codigo: "COCO78" },
  { id: "carmona", nombre: "Carmona", codigo: "CARM95" },
  { id: "barroso", nombre: "Barroso", codigo: "BARR19" },
  { id: "urtado", nombre: "Urtado", codigo: "URTA63" },
  { id: "mari", nombre: "Mari", codigo: "MARI84" },
];

const DEMO_CATEGORIAS = Array.from({ length: 20 }, (_, i) => ({
  id: `cat_${String(i + 1).padStart(2, "0")}`,
  nombre: [
    "Mejor Comentario Post-Créditos",
    "El/La que Siempre Llega Tarde",
    "Recomendador/a Oficial del Año",
    "Mejor Debate Filosófico",
    "Mayor Nivel de Spoilers sin Culpa",
    "Mejor Gusto en Cine Bizarro",
    "El/La que Siempre se Queda Dormido/a",
    "Mejor Meme del Grupo",
    "Llorón/a Oficial de la Función",
    "Mejor Proveedor/a de Snacks",
    "Mayor Fanatismo por un Director",
    "Espíritu Kaos Cine Klub",
    "Mejor Teoría Conspirativa de Finales",
    "El/La que Nunca Vio el Clásico",
    "Peor Puntería Eligiendo Película",
    "Mejor Imitación de Escena",
    "Crítico/a Más Implacable",
    "El/La de las Joyas Ocultas",
    "Mejor Outfit de Gala",
    "Revelación del Primer Aniversario",
  ][i],
  orden: i + 1,
  elegida: i < 12,
}));

// ============================================================================
// Cliente Supabase y estado de la aplicación
// ============================================================================
const sb =
  SUPABASE_URL && SUPABASE_ANON_KEY && typeof window !== "undefined" && window.supabase
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

const $app = document.getElementById("app");
const isAdminView = $app && $app.dataset.view === "admin";

const state = {
  isDemo: !sb,
  loading: true,
  loadError: "",

  categorias: [],
  nominados: [],
  integrantes: [],
  estado: {
    fase: "fase1",
    categoria_actual: "",
    categoria_revelada_actual: "",
    categorias_reveladas: [],
  },

  // Sesión votante
  voter: null,
  yaFase1: false,
  yaFase2: false,
  galaVotadas: [],
  codeDraft: "",
  loginError: "",

  // Selecciones en curso
  fase1Picks: [],
  fase1Confirm: false,
  fase2Step: 0,
  fase2Picks: {},
  fase2Confirm: false,
  selectedNomId: "",
  confirmStep: false,

  submitting: false,
  voteError: "",

  // Resultados revelados
  resultadosByCat: {}, // { [catId]: resultado }
  revealStartedAt: {}, // { [catId]: timestamp }

  // Admin
  adminKey: sessionStorage.getItem("kck_admin_key") || "",
  adminKeyDraft: "",
  adminAuthError: "",
  adminUnlocked: false,
  adminTab: "gala",
  adminData: null,
  adminMsg: "",
  adminCatsDraft: null,
  adminBusy: false,
  confirmReset: false,
};

let animTimer = null;
let pollTimer = null;

// ============================================================================
// Helpers DOM y formato
// ============================================================================
function el(tag, attrs, ...children) {
  const node = document.createElement(tag);
  for (const key in attrs || {}) {
    const val = attrs[key];
    if (key === "class") node.className = val;
    else if (key === "disabled") node.disabled = Boolean(val);
    else if (key === "readonly") node.readOnly = Boolean(val);
    else if (key.startsWith("on") && typeof val === "function") node[key] = val;
    else if (val !== null && val !== undefined && val !== false) {
      node.setAttribute(key, val === true ? "" : String(val));
    }
  }
  for (const child of children.flat()) {
    if (child !== null && child !== undefined && child !== false) {
      node.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
  }
  return node;
}

function normCode(val) {
  return val == null ? "" : String(val).trim().toUpperCase();
}

function copyText(text, label) {
  if (!navigator.clipboard || !navigator.clipboard.writeText) {
    state.adminMsg = "Seleccioná y copiá el texto manualmente.";
    render();
    return;
  }
  navigator.clipboard
    .writeText(text)
    .then(() => {
      state.adminMsg = label;
      render();
      setTimeout(() => {
        state.adminMsg = "";
        render();
      }, 2500);
    })
    .catch(() => {
      state.adminMsg = "No se pudo copiar automático.";
      render();
    });
}

// ============================================================================
// Capa de datos (Supabase RPC + Realtime / Demo fallback)
// ============================================================================
async function callRpc(fnName, params) {
  const { data, error } = await sb.rpc(fnName, params || {});
  if (error) throw new Error(error.message || "Error de conexión con Supabase.");
  if (data && data.ok === false) throw new Error(data.error || "Operación rechazada.");
  return data;
}

async function loadPublicData() {
  if (!sb) {
    state.isDemo = true;
    state.categorias = DEMO_CATEGORIAS;
    state.integrantes = DEMO_INTEGRANTES.map(({ id, nombre }) => ({ id, nombre }));
    state.nominados = [
      { id: "nom_01", categoria_id: "cat_01", votante_id: "lali", nombre: "Lali", subtitulo: "", imagen: "" },
      { id: "nom_02", categoria_id: "cat_01", votante_id: "coco", nombre: "Coco", subtitulo: "", imagen: "" },
      { id: "nom_03", categoria_id: "cat_01", votante_id: "mari", nombre: "Mari", subtitulo: "", imagen: "" },
    ];
    state.estado = {
      fase: "fase1",
      categoria_actual: "cat_01",
      categoria_revelada_actual: "",
      categorias_reveladas: [],
    };
    state.loading = false;
    await tryRestoreSession();
    return;
  }

  state.isDemo = false;
  try {
    const res = await callRpc("obtener_datos_publicos");
    state.categorias = res.categorias || [];
    state.nominados = res.nominados || [];
    state.integrantes = res.integrantes || [];
    state.estado = res.estado || state.estado;
    state.loadError = "";
    await tryRestoreSession();
    await syncRevealedResultsIfNeeded();
  } catch (err) {
    state.loadError = err && err.message ? err.message : "No se pudo conectar con Supabase.";
  } finally {
    state.loading = false;
  }
}

async function tryRestoreSession() {
  const saved = normCode(localStorage.getItem("kck_voter_code"));
  if (!saved || state.voter) return;
  try {
    await loginWithCode(saved, true);
  } catch (_e) {
    localStorage.removeItem("kck_voter_code");
  }
}

async function loginWithCode(rawCode, silent) {
  const code = normCode(rawCode);
  if (!code) {
    if (!silent) state.loginError = "Escribí tu código personal.";
    return false;
  }

  if (!sb) {
    const found = DEMO_INTEGRANTES.find((v) => v.codigo === code);
    if (!found) {
      if (!silent) state.loginError = "Código inválido. Probá con LALI14 o JUAN37 en modo demo.";
      return false;
    }
    state.voter = found;
    state.loginError = "";
    localStorage.setItem("kck_voter_code", found.codigo);
    return true;
  }

  const res = await callRpc("ingresar_votante", { p_codigo: code });
  state.voter = res.votante;
  state.yaFase1 = Boolean(res.ya_fase1);
  state.yaFase2 = Boolean(res.ya_fase2);
  state.galaVotadas = res.gala_votadas || [];
  state.loginError = "";
  localStorage.setItem("kck_voter_code", res.votante.codigo);
  return true;
}

async function handleEstadoUpdate(nextEstado) {
  if (!nextEstado) return;
  const prevCat = state.estado.categoria_actual;
  const prevFase = state.estado.fase;
  state.estado = nextEstado;

  // Si pasamos a votación o cambió la categoría, refrescamos nominados/categorías elegidas
  if (
    sb &&
    ((nextEstado.fase === "votacion" && nextEstado.categoria_actual !== prevCat) ||
      (nextEstado.fase !== prevFase && (nextEstado.fase === "fase2" || nextEstado.fase === "votacion")))
  ) {
    try {
      const pub = await callRpc("obtener_datos_publicos");
      state.categorias = pub.categorias || state.categorias;
      state.nominados = pub.nominados || state.nominados;
    } catch (_e) { }
  }

  if (nextEstado.categoria_actual !== prevCat) {
    state.selectedNomId = "";
    state.confirmStep = false;
    state.voteError = "";
  }

  await syncRevealedResultsIfNeeded();
  render();
}

async function syncRevealedResultsIfNeeded() {
  if (state.estado.fase === "revelando" && state.estado.categoria_revelada_actual) {
    const cid = state.estado.categoria_revelada_actual;
    if (!state.revealStartedAt[cid]) {
      state.revealStartedAt[cid] = Date.now();
    }
  }

  if (!sb) return;
  if (state.estado.fase === "revelando" || state.estado.fase === "finalizada") {
    try {
      const res = await callRpc("obtener_resultados_revelados");
      for (const item of res.resultados || []) {
        state.resultadosByCat[item.categoria.id] = item;
      }
    } catch (_e) { }
  }
}

function subscribeRealtime() {
  if (!sb) return;
  sb.channel("kck-estado")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "estado" },
      (payload) => {
        if (payload && payload.new) {
          if (isAdminView && state.adminUnlocked) {
            refreshAdminState();
          } else {
            handleEstadoUpdate(payload.new);
          }
        }
      }
    )
    .subscribe();

  pollTimer = setInterval(async () => {
    if (document.hidden) return;
    if (isAdminView && state.adminUnlocked) {
      await refreshAdminState(true);
    } else if (!isAdminView && state.voter) {
      try {
        const { data } = await sb.from("estado").select("*").eq("id", 1).single();
        if (data && JSON.stringify(data) !== JSON.stringify(state.estado)) {
          await handleEstadoUpdate(data);
        }
      } catch (_e) { }
    }
  }, FALLBACK_POLL_MS);
}

// ============================================================================
// Acciones de voto (Votante)
// ============================================================================
async function submitFase1() {
  if (state.submitting) return;
  state.submitting = true;
  state.voteError = "";
  render();

  try {
    if (!sb) {
      state.yaFase1 = true;
    } else {
      await callRpc("votar_fase1", {
        p_codigo: state.voter.codigo,
        p_categorias: state.fase1Picks,
      });
      state.yaFase1 = true;
    }
    state.fase1Confirm = false;
  } catch (err) {
    state.voteError = err.message || "No se pudo registrar tu voto.";
  } finally {
    state.submitting = false;
    render();
  }
}

async function submitFase2() {
  if (state.submitting) return;
  state.submitting = true;
  state.voteError = "";
  render();

  try {
    if (!sb) {
      state.yaFase2 = true;
    } else {
      await callRpc("votar_fase2", {
        p_codigo: state.voter.codigo,
        p_elecciones: state.fase2Picks,
      });
      state.yaFase2 = true;
    }
    state.fase2Confirm = false;
  } catch (err) {
    state.voteError = err.message || "No se pudieron enviar las nominaciones.";
  } finally {
    state.submitting = false;
    render();
  }
}

async function submitGalaVote(catId, nomId) {
  if (state.submitting) return;
  state.submitting = true;
  state.voteError = "";
  render();

  try {
    if (sb) {
      await callRpc("votar_gala", {
        p_codigo: state.voter.codigo,
        p_categoria_id: catId,
        p_nominado_id: nomId,
      });
    }
    if (!state.galaVotadas.includes(catId)) {
      state.galaVotadas = [...state.galaVotadas, catId];
    }
    state.confirmStep = false;
  } catch (err) {
    state.voteError = err.message || "No se pudo registrar tu voto.";
  } finally {
    state.submitting = false;
    render();
  }
}

// ============================================================================
// Acciones Admin
// ============================================================================
async function refreshAdminState(silent) {
  if (!sb) {
    state.adminData = buildDemoAdminSnapshot();
    state.adminUnlocked = true;
    if (!silent) render();
    return;
  }

  try {
    const res = await callRpc("admin_panel", {
      p_clave: state.adminKey,
      p_comando: "estado",
    });
    state.adminData = res;
    state.estado = res.estado;
    state.categorias = res.categorias;
    state.nominados = res.nominados;
    state.adminUnlocked = true;
    state.adminAuthError = "";
    sessionStorage.setItem("kck_admin_key", state.adminKey);
    if (!silent) render();
    else render();
  } catch (err) {
    state.adminUnlocked = false;
    sessionStorage.removeItem("kck_admin_key");
    if (!silent) state.adminAuthError = err.message || "Clave incorrecta.";
    render();
  }
}

async function runAdminCommand(comando, payload, successMsg) {
  if (state.adminBusy) return;
  state.adminBusy = true;
  state.adminMsg = "";
  render();

  try {
    if (!sb) {
      applyDemoAdminCommand(comando, payload);
      state.adminData = buildDemoAdminSnapshot();
    } else {
      const res = await callRpc("admin_panel", {
        p_clave: state.adminKey,
        p_comando: comando,
        p_payload: payload || {},
      });
      state.adminData = res;
      state.estado = res.estado;
      state.categorias = res.categorias;
      state.nominados = res.nominados;
    }
    if (successMsg) state.adminMsg = successMsg;
  } catch (err) {
    state.adminMsg = err.message || "Error al ejecutar comando.";
  } finally {
    state.adminBusy = false;
    render();
  }
}

function buildDemoAdminSnapshot() {
  return {
    estado: state.estado,
    categorias: state.categorias,
    nominados: state.nominados,
    integrantes: DEMO_INTEGRANTES,
    fase1: {
      votaron_count: 0,
      faltan: DEMO_INTEGRANTES.map((m) => m.nombre),
      ranking: state.categorias.map((c) => ({ ...c, votos: 0 })),
    },
    fase2: {
      votaron_count: 0,
      faltan: DEMO_INTEGRANTES.map((m) => m.nombre),
      por_categoria: state.categorias
        .filter((c) => c.elegida)
        .map((c) => ({
          id: c.id,
          nombre: c.nombre,
          ranking: DEMO_INTEGRANTES.map((m) => ({ id: m.id, nombre: m.nombre, votos: 0 })),
        })),
    },
    gala: {
      habilitados_count: 9,
      votaron_count: 0,
      faltan: [],
    },
  };
}

function applyDemoAdminCommand(comando, payload) {
  if (comando === "abrir_fase1") state.estado.fase = "fase1";
  else if (comando === "cerrar_fase1_elegir_top12") state.estado.fase = "fase2";
  else if (comando === "abrir_fase2") state.estado.fase = "fase2";
  else if (comando === "cerrar_fase2_fijar_top3") state.estado.fase = "cerrada";
  else if (comando === "abrir_votacion") {
    state.estado.fase = "votacion";
    state.estado.categoria_actual = payload.categoria_id;
  } else if (comando === "cerrar_votacion") {
    state.estado.fase = "cerrada";
    state.estado.categoria_actual = "";
  } else if (comando === "revelar_categoria") {
    const cid = payload.categoria_id || state.estado.categoria_actual || "cat_01";
    state.estado.fase = "revelando";
    state.estado.categoria_actual = "";
    state.estado.categoria_revelada_actual = cid;
    if (!state.estado.categorias_reveladas.includes(cid)) {
      state.estado.categorias_reveladas.push(cid);
    }
  } else if (comando === "finalizar_gala") {
    state.estado.fase = "finalizada";
    state.estado.categoria_actual = "";
  } else if (comando === "reiniciar") {
    state.estado = { fase: "fase1", categoria_actual: "", categoria_revelada_actual: "", categorias_reveladas: [] };
  }
}

// ============================================================================
// Render de pantallas (Votante)
// ============================================================================
function renderHeader() {
  return el(
    "header",
    { class: "header" },
    el("img", { class: "header__logo", src: LOGO_URL, alt: CLUB_NAME }),
    el(
      "div",
      { class: "header__titles" },
      el("h1", { class: "header__title" }, CLUB_NAME),
      el("p", { class: "header__sub" }, isAdminView ? "Panel de administración" : "Gala Primer Aniversario")
    ),
    !isAdminView && state.voter
      ? el(
        "div",
        { class: "header__user" },
        el("span", { class: "pill" }, state.voter.nombre),
        el(
          "button",
          {
            class: "btn btn--sm btn--ghost",
            type: "button",
            onclick: () => {
              localStorage.removeItem("kck_voter_code");
              state.voter = null;
              state.codeDraft = "";
              state.selectedNomId = "";
              state.confirmStep = false;
              render();
            },
          },
          "Salir"
        )
      )
      : null
  );
}

function renderLogin() {
  const input = el("input", {
    class: "input input--upper",
    type: "text",
    placeholder: "Ej: LALI14",
    autocomplete: "off",
    value: state.codeDraft,
    oninput: (e) => {
      state.codeDraft = e.target.value;
      if (state.loginError) state.loginError = "";
    },
    onkeydown: (e) => {
      if (e.key === "Enter") doLogin();
    },
  });

  async function doLogin() {
    try {
      const ok = await loginWithCode(state.codeDraft, false);
      if (ok) render();
      else render();
    } catch (err) {
      state.loginError = err.message || "Código inválido.";
      render();
    }
  }

  return el(
    "section",
    { class: "card" },
    el("p", { class: "eyebrow" }, "Alfombra roja"),
    el("h2", {}, "Ingresá con tu código"),
    el("p", { class: "muted" }, "Escribí tu código del club para participar de la votación."),
    el("div", { style: "margin-top: 16px;" }, input),
    state.loginError ? el("div", { class: "error-msg" }, state.loginError) : null,
    el(
      "div",
      { class: "actions" },
      el("button", { class: "btn btn--full", type: "button", onclick: doLogin }, "Entrar")
    )
  );
}

function renderWaiting(title, subtitle) {
  return el(
    "section",
    { class: "card card--hero" },
    el("p", { class: "eyebrow" }, "En vivo"),
    el("h2", {}, title),
    el("div", { class: "pulse-dots", "aria-hidden": "true" }, el("span"), el("span"), el("span")),
    el("p", { class: "muted" }, subtitle)
  );
}

function renderFase1() {
  if (state.yaFase1) {
    return el(
      "section",
      { class: "card card--hero" },
      el("p", { class: "eyebrow" }, "Etapa 1 • Categorías"),
      el("h2", {}, "¡Tu voto de categorías quedó registrado!"),
      el("div", { class: "ok-msg" }, "Las 12 categorías más votadas pasan a la etapa de nominaciones."),
      el("p", { class: "muted" }, "Podés cerrar esta página. Te avisamos cuando se abra la votación de nominados.")
    );
  }

  const targetCount = Math.min(FASE1_CANTIDAD_CATEGORIAS, state.categorias.length);
  const pickedSet = new Set(state.fase1Picks);
  const isComplete = pickedSet.size === targetCount;

  return el(
    "section",
    { class: "card" },
    el("p", { class: "eyebrow" }, "Etapa 1 • 1 semana antes"),
    el("h2", {}, `Elegí ${targetCount} categorías para la gala`),
    el("p", { class: "muted" }, `De las ${state.categorias.length} propuestas, las ${targetCount} más votadas quedarán en la ceremonia.`),
    el(
      "div",
      { class: "counter-bar" },
      el("span", {}, "Categorías seleccionadas"),
      el("span", { class: "counter-bar__badge" + (isComplete ? " is-done" : "") }, `${pickedSet.size} / ${targetCount}`)
    ),
    el(
      "div",
      { class: "nominees" },
      state.categorias.map((c) => {
        const selected = pickedSet.has(c.id);
        const disabled = !selected && pickedSet.size >= targetCount;
        return el(
          "button",
          {
            type: "button",
            class: "nominee" + (selected ? " is-selected" : ""),
            disabled,
            onclick: () => {
              state.fase1Picks = selected
                ? state.fase1Picks.filter((id) => id !== c.id)
                : [...state.fase1Picks, c.id];
              state.fase1Confirm = false;
              state.voteError = "";
              render();
            },
          },
          el("span", { class: "nominee__info" }, el("span", { class: "nominee__name" }, c.nombre)),
          el("span", { class: "nominee__check" }, selected ? "✓" : "")
        );
      })
    ),
    state.voteError ? el("div", { class: "error-msg" }, state.voteError) : null,
    state.fase1Confirm
      ? el(
        "div",
        { class: "actions" },
        el(
          "button",
          { type: "button", class: "btn btn--crimson btn--full", disabled: state.submitting, onclick: submitFase1 },
          state.submitting ? "Enviando selección…" : `Confirmar mis ${targetCount} categorías`
        ),
        el(
          "button",
          {
            type: "button",
            class: "btn btn--ghost btn--full",
            disabled: state.submitting,
            onclick: () => {
              state.fase1Confirm = false;
              render();
            },
          },
          "Seguir revisando"
        )
      )
      : el(
        "div",
        { class: "actions" },
        el(
          "button",
          {
            type: "button",
            class: "btn btn--full",
            disabled: !isComplete,
            onclick: () => {
              state.fase1Confirm = true;
              render();
            },
          },
          isComplete ? `Enviar mis ${targetCount} categorías` : `Elegí ${targetCount - pickedSet.size} más para continuar`
        )
      )
  );
}

function renderFase2() {
  if (state.yaFase2) {
    return el(
      "section",
      { class: "card card--hero" },
      el("p", { class: "eyebrow" }, "Etapa 2 • Nominaciones"),
      el("h2", {}, "¡Tus nominaciones quedaron registradas!"),
      el("div", { class: "ok-msg" }, "Los 3 más votados de cada terna se revelarán en la gala."),
      el("p", { class: "muted" }, "¡Nos vemos en vivo en la ceremonia!")
    );
  }

  const cats = state.categorias.filter((c) => c.elegida);
  if (!cats.length) {
    return renderWaiting("Preparando las 12 categorías…", "En cuanto estén confirmadas vas a poder elegir nominados.");
  }

  const perCatNeed = Math.min(FASE2_NOMINADOS_POR_CAT, state.integrantes.length);
  const stepIdx = Math.max(0, Math.min(state.fase2Step, cats.length - 1));
  const currentCat = cats[stepIdx];
  const currentPicks = state.fase2Picks[currentCat.id] || [];
  const pickedSet = new Set(currentPicks);
  const catDone = currentPicks.length === perCatNeed;
  const allDone = cats.every((c) => (state.fase2Picks[c.id] || []).length === perCatNeed);
  const isLast = stepIdx === cats.length - 1;

  return el(
    "section",
    { class: "card" },
    el("p", { class: "eyebrow" }, `Etapa 2 • Categoría ${stepIdx + 1} de ${cats.length}`),
    el("h2", {}, currentCat.nombre),
    el("p", { class: "muted" }, `Elegí ${perCatNeed} integrantes para nominar en esta categoría.`),
    el(
      "div",
      { class: "counter-bar" },
      el("span", {}, "Nominados en esta terna"),
      el("span", { class: "counter-bar__badge" + (catDone ? " is-done" : "") }, `${currentPicks.length} / ${perCatNeed}`)
    ),
    el(
      "div",
      { class: "nominees nominees--grid" },
      state.integrantes.map((m) => {
        const selected = pickedSet.has(m.id);
        const disabled = !selected && currentPicks.length >= perCatNeed;
        return el(
          "button",
          {
            type: "button",
            class: "nominee" + (selected ? " is-selected" : ""),
            disabled,
            onclick: () => {
              const prev = state.fase2Picks[currentCat.id] || [];
              state.fase2Picks[currentCat.id] = selected
                ? prev.filter((id) => id !== m.id)
                : [...prev, m.id];
              state.fase2Confirm = false;
              state.voteError = "";
              render();
            },
          },
          el("span", { class: "nominee__info" }, el("span", { class: "nominee__name" }, m.nombre)),
          el("span", { class: "nominee__check" }, selected ? "✓" : "")
        );
      })
    ),
    state.voteError ? el("div", { class: "error-msg" }, state.voteError) : null,
    state.fase2Confirm && allDone
      ? el(
        "div",
        { class: "actions" },
        el(
          "button",
          { type: "button", class: "btn btn--crimson btn--full", disabled: state.submitting, onclick: submitFase2 },
          state.submitting ? "Enviando nominaciones…" : `Confirmar nominaciones (${cats.length} categorías)`
        ),
        el(
          "button",
          {
            type: "button",
            class: "btn btn--ghost btn--full",
            disabled: state.submitting,
            onclick: () => {
              state.fase2Confirm = false;
              render();
            },
          },
          "Revisar"
        )
      )
      : el(
        "div",
        { class: "actions" },
        stepIdx > 0
          ? el(
            "button",
            {
              type: "button",
              class: "btn btn--ghost btn--flex",
              onclick: () => {
                state.fase2Step = stepIdx - 1;
                render();
              },
            },
            "Anterior"
          )
          : null,
        !isLast
          ? el(
            "button",
            {
              type: "button",
              class: "btn btn--flex",
              disabled: !catDone,
              onclick: () => {
                state.fase2Step = stepIdx + 1;
                render();
              },
            },
            "Siguiente categoría"
          )
          : el(
            "button",
            {
              type: "button",
              class: "btn btn--flex",
              disabled: !allDone,
              onclick: () => {
                state.fase2Confirm = true;
                render();
              },
            },
            "Finalizar nominaciones"
          )
      )
  );
}

function renderLiveVoting() {
  const cat = state.categorias.find((c) => c.id === state.estado.categoria_actual);
  if (!cat) {
    return renderWaiting("Esperando la próxima categoría…", "Cuando presenten la terna en vivo, aparece acá automáticamente.");
  }

  const noms = state.nominados.filter((n) => n.categoria_id === cat.id);
  const nominatedSelf = noms.some((n) => n.votante_id === state.voter.id);

  if (nominatedSelf) {
    return el(
      "section",
      { class: "card card--hero" },
      el("p", { class: "eyebrow" }, cat.nombre),
      el("h2", {}, "¡Estás nominado/a en esta terna!"),
      el("div", { class: "warn-box" }, "Por regla de la gala, los 3 nominados no votan en su propia categoría."),
      el("div", { class: "pulse-dots", "aria-hidden": "true" }, el("span"), el("span"), el("span")),
      el("p", { class: "muted" }, "Relajate mientras el resto del club vota. En instantes abrimos el sobre.")
    );
  }

  if (state.galaVotadas.includes(cat.id)) {
    return el(
      "section",
      { class: "card card--hero" },
      el("p", { class: "eyebrow" }, cat.nombre),
      el("h2", {}, "¡Voto registrado!"),
      el("div", { class: "ok-msg" }, "Tu voto quedó guardado en secreto."),
      el("div", { class: "pulse-dots", "aria-hidden": "true" }, el("span"), el("span"), el("span")),
      el("p", { class: "muted" }, "Esperando el cierre para revelar al ganador en todas las pantallas…")
    );
  }

  const selectedNom = noms.find((n) => n.id === state.selectedNomId) || null;

  return el(
    "section",
    { class: "card" },
    el("p", { class: "eyebrow" }, "Votación en vivo"),
    el("h2", {}, cat.nombre),
    el("p", { class: "muted" }, "Elegí a tu ganador/a entre los 3 nominados."),
    el(
      "div",
      { class: "nominees" },
      noms.map((n) => {
        const selected = n.id === state.selectedNomId;
        return el(
          "button",
          {
            type: "button",
            class: "nominee" + (selected ? " is-selected" : ""),
            onclick: () => {
              state.selectedNomId = n.id;
              state.confirmStep = false;
              state.voteError = "";
              render();
            },
          },
          n.imagen ? el("img", { class: "nominee__img", src: n.imagen, alt: n.nombre }) : null,
          el(
            "span",
            { class: "nominee__info" },
            el("span", { class: "nominee__name" }, n.nombre),
            n.subtitulo ? el("span", { class: "nominee__sub" }, n.subtitulo) : null
          ),
          el("span", { class: "nominee__check" }, selected ? "✓" : "")
        );
      })
    ),
    state.voteError ? el("div", { class: "error-msg" }, state.voteError) : null,
    state.confirmStep && selectedNom
      ? el(
        "div",
        { class: "actions" },
        el(
          "button",
          {
            type: "button",
            class: "btn btn--crimson btn--full",
            disabled: state.submitting,
            onclick: () => submitGalaVote(cat.id, selectedNom.id),
          },
          state.submitting ? "Enviando voto…" : `Confirmar voto por ${selectedNom.nombre}`
        ),
        el(
          "button",
          {
            type: "button",
            class: "btn btn--ghost btn--full",
            disabled: state.submitting,
            onclick: () => {
              state.confirmStep = false;
              render();
            },
          },
          "Cambiar elección"
        )
      )
      : el(
        "div",
        { class: "actions" },
        el(
          "button",
          {
            type: "button",
            class: "btn btn--full",
            disabled: !selectedNom,
            onclick: () => {
              state.confirmStep = true;
              render();
            },
          },
          "Votar"
        )
      )
  );
}

function renderReveal() {
  const catId = state.estado.categoria_revelada_actual;
  const cat = state.categorias.find((c) => c.id === catId);
  const res = state.resultadosByCat[catId] || (cat ? { categoria: cat, ganadores: [], es_empate: false, conteos: [] } : null);

  if (!res) {
    return renderWaiting("Preparando el sobre…", "En instantes revelamos al ganador.");
  }

  const startedAt = state.revealStartedAt[catId] || Date.now();
  const elapsed = Date.now() - startedAt;
  const isCountingDown = elapsed < SUSPENSE_MS;

  const hero = el("section", { class: "card card--hero" }, el("p", { class: "eyebrow" }, res.categoria.nombre));

  if (isCountingDown) {
    const sec = Math.floor(elapsed / 1000);
    const frac = (elapsed % 1000) / 1000;
    const deg = Math.round(frac * 360);
    const jitter = () => ((Math.random() - 0.5) * 2.5).toFixed(1);

    hero.append(
      el("h2", {}, "Y el premio es para…"),
      el(
        "div",
        {
          class: "leader",
          style: `background-image: conic-gradient(rgba(212,70,124,.14) ${deg}deg, rgba(28,19,43,.03) 0); transform: translate(${jitter()}px, ${jitter()}px);`,
        },
        el("div", { class: "leader__hand", style: `transform: rotate(${deg}deg)` }),
        el("div", { class: "leader__num" }, String(Math.max(1, Math.ceil(SUSPENSE_MS / 1000) - sec)))
      )
    );
  } else {
    if (res.ganadores && res.ganadores.length) {
      const winnerNames = res.ganadores.map((g) => g.nombre).join(" y ");
      hero.append(
        el("p", { class: "winner-label" }, res.es_empate ? "¡Empate en la gala!" : "And the Kaos goes to…"),
        el("div", { class: "winner-name" }, winnerNames)
      );
    } else {
      hero.append(el("p", { class: "muted" }, "Sin votos registrados en esta categoría."));
    }

    if (res.conteos && res.conteos.length) {
      const max = Math.max(1, ...res.conteos.map((c) => c.votos));
      const winnerIds = new Set((res.ganadores || []).map((g) => g.id));
      hero.append(
        el(
          "div",
          { class: "bars" },
          res.conteos.map((c) =>
            el(
              "div",
              { class: "bar-row" },
              el("span", { class: "bar-row__name" }, c.nombre),
              el(
                "div",
                { class: "bar-row__track" },
                el("div", {
                  class: "bar-row__fill" + (winnerIds.has(c.id) ? " is-winner" : ""),
                  style: `width: ${Math.round((c.votos / max) * 100)}%`,
                })
              ),
              el("span", { class: "muted" }, `${c.votos}`)
            )
          )
        )
      );
    }
  }

  const prevIds = (state.estado.categorias_reveladas || []).filter((id) => id !== catId);
  const prevResults = prevIds.map((id) => state.resultadosByCat[id]).filter(Boolean);

  return el(
    "div",
    {},
    hero,
    prevResults.length
      ? el(
        "section",
        { class: "card" },
        el("p", { class: "eyebrow" }, "Palmarés parcial"),
        el("h2", {}, "Ganadores anteriores"),
        el(
          "div",
          { class: "summary-list" },
          prevResults.map((r) =>
            el(
              "div",
              { class: "summary-item" },
              el("span", { class: "summary-item__cat" }, r.categoria.nombre),
              el(
                "span",
                { class: "summary-item__win" },
                r.ganadores && r.ganadores.length ? r.ganadores.map((g) => g.nombre).join(" y ") : "—"
              )
            )
          )
        )
      )
      : null
  );
}

function renderClosing() {
  const results = (state.estado.categorias_reveladas || [])
    .map((id) => state.resultadosByCat[id])
    .filter(Boolean);

  return el(
    "section",
    { class: "card card--hero" },
    el("p", { class: "eyebrow" }, "Fin de la ceremonia"),
    el("h2", {}, "Todos los ganadores de la noche"),
    el("p", { class: "muted" }, "¡Feliz primer aniversario, Kaos Cine Klub!"),
    results.length
      ? el(
        "div",
        { class: "summary-list" },
        results.map((r) =>
          el(
            "div",
            { class: "summary-item" },
            el("span", { class: "summary-item__cat" }, r.categoria.nombre),
            el(
              "span",
              { class: "summary-item__win" },
              r.ganadores && r.ganadores.length ? r.ganadores.map((g) => g.nombre).join(" y ") : "—"
            )
          )
        )
      )
      : el("p", { class: "muted" }, "No hay categorías reveladas aún.")
  );
}

// ============================================================================
// Render Admin (admin.html) — Botones de 1 clic
// ============================================================================
function renderAdminLock() {
  const inp = el("input", {
    class: "input",
    type: "password",
    placeholder: "Clave de administración",
    value: state.adminKeyDraft,
    oninput: (e) => {
      state.adminKeyDraft = e.target.value;
    },
    onkeydown: (e) => {
      if (e.key === "Enter") tryUnlock();
    },
  });

  async function tryUnlock() {
    state.adminKey = state.adminKeyDraft.trim();
    if (!state.adminKey) {
      state.adminAuthError = "Escribí la clave.";
      render();
      return;
    }
    await refreshAdminState(false);
  }

  return el(
    "section",
    { class: "card" },
    el("p", { class: "eyebrow" }, "Organizadoras"),
    el("h2", {}, "Acceso al panel"),
    el("p", { class: "muted" }, "La clave por defecto en el script SQL es estoescine (podés cambiarla en Supabase → config_privada)."),
    el("div", { style: "margin-top: 14px;" }, inp),
    state.adminAuthError ? el("div", { class: "error-msg" }, state.adminAuthError) : null,
    el(
      "div",
      { class: "actions" },
      el("button", { class: "btn btn--full", type: "button", onclick: tryUnlock }, "Entrar al panel")
    )
  );
}

function renderAdmin() {
  if (!state.adminUnlocked) return renderAdminLock();

  const data = state.adminData || buildDemoAdminSnapshot();
  const est = data.estado;
  const tabs = [
    ["gala", "Gala en vivo"],
    ["fase1", "1. Categorías (20 → 12)"],
    ["fase2", "2. Nominados (Top 3)"],
    ["codigos", "Códigos (12)"],
  ];

  const statusCard = el(
    "section",
    { class: "card" },
    el("div", { style: "display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;" },
      el("div", {},
        el("p", { class: "eyebrow" }, "Estado actual"),
        el("h2", { style: "margin:0;" }, `Fase: ${est.fase.toUpperCase()}`)
      ),
      el("div", { class: "actions", style: "margin:0;" },
        el("button", { class: "btn btn--sm btn--ghost", type: "button", disabled: state.adminBusy, onclick: () => runAdminCommand("cerrar_votacion", {}, "Pasado a sala de espera.") }, "Sala de espera"),
        el("button", { class: "btn btn--sm btn--crimson", type: "button", disabled: state.adminBusy, onclick: () => runAdminCommand("finalizar_gala", {}, "¡Gala finalizada!") }, "Finalizar gala")
      )
    )
  );

  const tabBar = el(
    "div",
    { class: "tabs" },
    tabs.map(([id, label]) =>
      el(
        "button",
        {
          type: "button",
          class: "tab-btn" + (state.adminTab === id ? " is-active" : ""),
          onclick: () => {
            state.adminTab = id;
            render();
          },
        },
        label
      )
    )
  );

  let panel = null;

  if (state.adminTab === "gala") {
    const elegidas = (data.categorias || []).filter((c) => c.elegida);
    const activeCat = elegidas.find((c) => c.id === est.categoria_actual);
    const reveladasSet = new Set(est.categorias_reveladas || []);

    panel = el(
      "div",
      {},
      activeCat
        ? el(
          "section",
          { class: "card" },
          el("p", { class: "eyebrow" }, "Votación abierta ahora"),
          el("h2", {}, activeCat.nombre),
          el("p", {}, "Votaron: ", el("strong", {}, `${data.gala.votaron_count} de ${data.gala.habilitados_count} habilitados`), " (los 3 nominados no votan)"),
          el("p", { class: "muted" }, data.gala.faltan.length ? `Faltan votar: ${data.gala.faltan.join(", ")}` : "¡Ya votaron todos los habilitados!"),
          el(
            "div",
            { class: "actions" },
            el("button", {
              class: "btn btn--crimson btn--full",
              type: "button",
              disabled: state.adminBusy,
              onclick: () => runAdminCommand("revelar_categoria", { categoria_id: activeCat.id }, `Revelando: ${activeCat.nombre}`),
            }, "Cerrar votación y revelar ganador")
          )
        )
        : null,
      el(
        "section",
        { class: "card" },
        el("p", { class: "eyebrow" }, `Las ${elegidas.length} categorías de la gala`),
        el("h2", {}, "Control en vivo"),
        !elegidas.length
          ? el("p", { class: "muted" }, "Todavía no se eligieron las 12 categorías. Cerrá la Etapa 1 primero.")
          : el(
            "div",
            { class: "summary-list" },
            elegidas.map((c) => {
              const isOpen = est.categoria_actual === c.id && est.fase === "votacion";
              const isRev = reveladasSet.has(c.id);
              const nomsCount = (data.nominados || []).filter((n) => n.categoria_id === c.id).length;
              return el(
                "div",
                { class: "summary-item" + (isOpen ? " summary-item--active" : "") },
                el(
                  "div",
                  { style: "min-width:0;flex:1;" },
                  el("div", { class: "summary-item__cat" }, c.nombre),
                  el("div", { class: "muted", style: "font-size:0.78rem;margin:2px 0 0;" },
                    isRev ? "✓ Revelada" : isOpen ? "En votación ahora" : `${nomsCount} nominados`
                  )
                ),
                el(
                  "div",
                  { style: "display:flex;gap:6px;flex:none;" },
                  el("button", {
                    class: "btn btn--sm" + (isOpen ? " btn--ghost" : ""),
                    type: "button",
                    disabled: state.adminBusy || isOpen || nomsCount === 0,
                    onclick: () => runAdminCommand("abrir_votacion", { categoria_id: c.id }, `Votación abierta: ${c.nombre}`),
                  }, isRev ? "Reabrir" : "Abrir"),
                  isOpen
                    ? el("button", {
                      class: "btn btn--sm btn--crimson",
                      type: "button",
                      disabled: state.adminBusy,
                      onclick: () => runAdminCommand("revelar_categoria", { categoria_id: c.id }, `Revelando: ${c.nombre}`),
                    }, "Revelar")
                    : null
                )
              );
            })
          )
      )
    );
  } else if (state.adminTab === "fase1") {
    const f1 = data.fase1;
    if (state.adminCatsDraft === null) {
      state.adminCatsDraft = (data.categorias || []).map((c) => c.nombre).join("\n");
    }
    const ta = el("textarea", {
      class: "textarea",
      oninput: (e) => {
        state.adminCatsDraft = e.target.value;
      },
    });
    ta.value = state.adminCatsDraft;

    async function saveCategories() {
      const lines = (state.adminCatsDraft || "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (!lines.length) {
        state.adminMsg = "Escribí al menos una categoría.";
        render();
        return;
      }
      const payloadCats = lines.map((nombre, i) => ({
        id: `cat_${String(i + 1).padStart(2, "0")}`,
        nombre,
        orden: i + 1,
      }));
      await runAdminCommand("guardar_categorias", { categorias: payloadCats }, "Categorías guardadas.");
      state.adminCatsDraft = null;
    }

    panel = el(
      "div",
      {},
      el(
        "section",
        { class: "card" },
        el("p", { class: "eyebrow" }, "Etapa 1 • Votación de categorías"),
        el("h2", {}, `Votaron ${f1.votaron_count} de ${data.integrantes.length}`),
        el("p", { class: "muted" }, f1.faltan.length ? `Faltan votar: ${f1.faltan.join(", ")}` : "¡Ya votaron los 12!"),
        el(
          "div",
          { class: "actions" },
          el("button", {
            class: "btn btn--sm btn--ghost",
            type: "button",
            disabled: state.adminBusy,
            onclick: () => runAdminCommand("abrir_fase1", {}, "Etapa 1 abierta."),
          }, "Abrir Etapa 1"),
          el("button", {
            class: "btn btn--flex",
            type: "button",
            disabled: state.adminBusy,
            onclick: () => runAdminCommand("cerrar_fase1_elegir_top12", {}, "¡Top 12 elegido! Pasamos a Etapa 2 (Nominaciones)."),
          }, "Cerrar Etapa 1 y elegir Top 12")
        ),
        el(
          "div",
          { class: "summary-list" },
          f1.ranking.map((c, idx) =>
            el(
              "div",
              { class: "summary-item" + (c.elegida ? " summary-item--active" : "") },
              el("span", { class: "summary-item__cat" }, `${idx + 1}. ${c.nombre}`),
              el("span", { class: "summary-item__win" }, `${c.votos} votos${idx < 12 ? " · Top 12" : ""}`)
            )
          )
        )
      ),
      el(
        "section",
        { class: "card" },
        el("h3", {}, "Editar lista de categorías (una por línea)"),
        el("p", { class: "muted" }, "Podés modificar los 20 nombres acá mismo antes de abrir la votación."),
        ta,
        el(
          "div",
          { class: "actions" },
          el("button", { class: "btn", type: "button", disabled: state.adminBusy, onclick: saveCategories }, "Guardar categorías")
        )
      )
    );
  } else if (state.adminTab === "fase2") {
    const f2 = data.fase2;
    panel = el(
      "div",
      {},
      el(
        "section",
        { class: "card" },
        el("p", { class: "eyebrow" }, "Etapa 2 • Votación de nominados"),
        el("h2", {}, `Votaron ${f2.votaron_count} de ${data.integrantes.length}`),
        el("p", { class: "muted" }, f2.faltan.length ? `Faltan votar: ${f2.faltan.join(", ")}` : "¡Ya votaron los 12!"),
        el(
          "div",
          { class: "actions" },
          el("button", {
            class: "btn btn--sm btn--ghost",
            type: "button",
            disabled: state.adminBusy,
            onclick: () => runAdminCommand("abrir_fase2", {}, "Etapa 2 abierta."),
          }, "Abrir Etapa 2"),
          el("button", {
            class: "btn btn--flex",
            type: "button",
            disabled: state.adminBusy,
            onclick: () => runAdminCommand("cerrar_fase2_fijar_top3", {}, "¡Top 3 fijado para las 12 categorías! Listo para la gala."),
          }, "Cerrar Etapa 2 y fijar Top 3")
        )
      ),
      f2.por_categoria.map((item) =>
        el(
          "section",
          { class: "card" },
          el("h3", {}, item.nombre),
          el(
            "div",
            { class: "summary-list" },
            item.ranking.slice(0, 5).map((m, i) =>
              el(
                "div",
                { class: "summary-item" + (i < 3 ? " summary-item--active" : "") },
                el("span", { class: "summary-item__cat" }, `${i + 1}. ${m.nombre}`),
                el("span", { class: "summary-item__win" }, `${m.votos} votos${i < 3 ? " · Top 3" : ""}`)
              )
            )
          )
        )
      )
    );
  } else {
    const listText = data.integrantes.map((m) => `${m.nombre}: ${m.codigo || ""}`).join("\n");
    panel = el(
      "div",
      {},
      el(
        "section",
        { class: "card" },
        el("p", { class: "eyebrow" }, "Los 12 integrantes"),
        el("h2", {}, "Códigos personales"),
        el(
          "div",
          { class: "summary-list" },
          data.integrantes.map((m) =>
            el(
              "div",
              { class: "summary-item" },
              el("span", { class: "summary-item__cat" }, m.nombre),
              el("span", { class: "summary-item__win" }, m.codigo || "—")
            )
          )
        ),
        el(
          "div",
          { class: "actions" },
          el("button", { class: "btn", type: "button", onclick: () => copyText(listText, "Lista copiada para WhatsApp") }, "Copiar lista para WhatsApp")
        )
      ),
      el(
        "section",
        { class: "card" },
        el("h3", {}, "Ensayos y reinicio"),
        el("p", { class: "muted" }, "Usalo si estuvieron probando y quieren borrar todos los votos antes de arrancar en serio."),
        el(
          "div",
          { class: "actions" },
          state.confirmReset
            ? [
              el("button", {
                class: "btn btn--crimson",
                type: "button",
                disabled: state.adminBusy,
                onclick: async () => {
                  state.confirmReset = false;
                  await runAdminCommand("reiniciar", { borrar_votos: true }, "Todo reiniciado a Etapa 1.");
                },
              }, "Sí, borrar todos los votos"),
              el("button", {
                class: "btn btn--ghost",
                type: "button",
                onclick: () => {
                  state.confirmReset = false;
                  render();
                },
              }, "Cancelar"),
            ]
            : el("button", {
              class: "btn btn--ghost",
              type: "button",
              onclick: () => {
                state.confirmReset = true;
                render();
              },
            }, "Reiniciar todo (borrar votos)")
        )
      )
    );
  }

  return el(
    "div",
    {},
    statusCard,
    tabBar,
    state.adminMsg ? el("div", { class: "ok-msg", style: "margin-bottom: 14px;" }, state.adminMsg) : null,
    panel
  );
}

// ============================================================================
// Render principal y arranque
// ============================================================================
function render() {
  clearTimeout(animTimer);

  const nodes = [renderHeader()];

  if (state.isDemo) {
    nodes.push(
      el(
        "div",
        { class: "demo-banner" },
        "Modo vista previa: pegá SUPABASE_URL y SUPABASE_ANON_KEY en js/app.js para conectar la base real."
      )
    );
  }

  if (state.loading) {
    nodes.push(renderWaiting("Cargando la gala…", "Conectando con el club."));
  } else if (state.loadError) {
    nodes.push(
      el(
        "section",
        { class: "card" },
        el("h2", {}, "No se pudo conectar"),
        el("div", { class: "error-msg" }, state.loadError),
        el(
          "div",
          { class: "actions" },
          el(
            "button",
            {
              class: "btn",
              type: "button",
              onclick: async () => {
                state.loading = true;
                render();
                await loadPublicData();
                render();
              },
            },
            "Reintentar"
          )
        )
      )
    );
  } else if (isAdminView) {
    nodes.push(renderAdmin());
  } else if (!state.voter) {
    nodes.push(renderLogin());
  } else {
    switch (state.estado.fase) {
      case "fase1":
        nodes.push(renderFase1());
        break;
      case "fase2":
        nodes.push(renderFase2());
        break;
      case "votacion":
        nodes.push(renderLiveVoting());
        break;
      case "revelando":
        nodes.push(renderReveal());
        break;
      case "finalizada":
        nodes.push(renderClosing());
        break;
      default:
        nodes.push(
          renderWaiting(
            "Esperando el próximo bloque…",
            "La sala está lista. Apenas abran la votación o revelen un premio, aparece acá."
          )
        );
    }
  }

  nodes.push(el("p", { class: "status-foot" }, `${CLUB_NAME} • En vivo`));
  $app.replaceChildren(...nodes);

  if (!isAdminView && state.voter && state.estado.fase === "revelando" && state.estado.categoria_revelada_actual) {
    const startedAt = state.revealStartedAt[state.estado.categoria_revelada_actual] || 0;
    if (Date.now() - startedAt < SUSPENSE_MS) {
      animTimer = setTimeout(render, 60);
    }
  }
}

(async function init() {
  render();
  await loadPublicData();
  if (isAdminView && state.adminKey) {
    await refreshAdminState(true);
  }
  subscribeRealtime();
  render();
})();
