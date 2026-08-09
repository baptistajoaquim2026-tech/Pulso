// ============================================================
// Painel de gestão do Pulso.
// Trabalha sobre uma cópia em localStorage (rascunho do navegador).
// Ao carregar pela 1ª vez, parte do conteúdo em data/articles.js.
// Exportar gera um novo ficheiro data/articles.js para publicar.
// ============================================================

const DRAFT_KEY = "pulso_articles_draft";
let draftArticles = [];
let editingId = null;

// ---- Persistência local (rascunho) ----
function loadDraft() {
  const raw = localStorage.getItem(DRAFT_KEY);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (e) {
      console.warn("Rascunho corrompido, a repor a partir do ficheiro original.");
    }
  }
  return JSON.parse(JSON.stringify(window.PULSO_ARTICLES || []));
}

function saveDraft() {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draftArticles));
  updateStatus();
}

function isDirty() {
  const original = JSON.stringify(window.PULSO_ARTICLES || []);
  const current = JSON.stringify(draftArticles);
  return original !== current;
}

function updateStatus() {
  const el = document.getElementById("draftStatus");
  if (!el) return;
  if (isDirty()) {
    el.textContent = "Tens alterações por publicar. Não te esqueças de descarregar o ficheiro.";
    el.classList.add("is-dirty");
  } else {
    el.textContent = "Sem alterações pendentes — tudo igual ao ficheiro publicado.";
    el.classList.remove("is-dirty");
  }
}

// ---- Utilitários ----
function generateId() {
  return "art-" + Date.now().toString(36);
}

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

// ---- Popular selects de categoria ----
function populateCategorySelects() {
  const fieldCategory = document.getElementById("fieldCategory");
  const filterCategory = document.getElementById("filterCategory");
  const categories = window.PULSO_CATEGORIES || [];

  if (categories.length === 0) {
    console.error(
      "window.PULSO_CATEGORIES está vazio ou não foi carregado. " +
      "Confirma que a pasta 'data' (com categories.js e articles.js) está " +
      "ao lado de admin.html, e que o ficheiro data/categories.js foi incluído antes de js/admin.js."
    );
    return false;
  }

  categories.forEach((cat) => {
    const opt1 = document.createElement("option");
    opt1.value = cat.key;
    opt1.textContent = cat.name;
    fieldCategory.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = cat.key;
    opt2.textContent = cat.name;
    filterCategory.appendChild(opt2);
  });
  return true;
}

// ---- Renderizar lista de artigos ----
function renderArticleList() {
  const listEl = document.getElementById("articleList");
  const countEl = document.getElementById("articleCount");
  const filter = document.getElementById("filterCategory").value;

  const sorted = pulsoSortedArticles(draftArticles).filter((a) => !filter || a.category === filter);
  countEl.textContent = `(${draftArticles.length})`;

  if (sorted.length === 0) {
    listEl.innerHTML = `<p class="empty-note">Sem artigos para mostrar.</p>`;
    return;
  }

  listEl.innerHTML = sorted
    .map((a) => {
      const cat = pulsoGetCategory(a.category);
      const colorVar = cat ? `var(${cat.colorVar})` : "var(--text-muted)";
      return `
      <div class="article-row" data-id="${a.id}">
        <span class="article-row-dot" style="--c: ${colorVar}; background: ${colorVar}"></span>
        <div class="article-row-body">
          <div class="article-row-title">${escapeHTML(a.title)}</div>
          <div class="article-row-meta">
            <span>${cat ? cat.name : a.category}</span>
            <span>·</span>
            <span>${pulsoFormatDate(a.date)}</span>
            ${a.featured ? '<span class="featured-flag">· destacado</span>' : ""}
          </div>
        </div>
        <div class="article-row-actions">
          <button type="button" class="icon-btn" data-action="edit" data-id="${a.id}">Editar</button>
          <button type="button" class="icon-btn danger" data-action="delete" data-id="${a.id}">Eliminar</button>
        </div>
      </div>`;
    })
    .join("");
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

// ---- Formulário ----
function resetForm() {
  document.getElementById("articleForm").reset();
  document.getElementById("fieldDate").value = todayISO();
  editingId = null;
  document.getElementById("formTitle").textContent = "Novo artigo";
  document.getElementById("submitBtn").textContent = "Guardar artigo";
  document.getElementById("cancelEditBtn").hidden = true;
}

function loadArticleIntoForm(id) {
  const article = draftArticles.find((a) => a.id === id);
  if (!article) return;
  editingId = id;
  document.getElementById("fieldTitle").value = article.title;
  document.getElementById("fieldExcerpt").value = article.excerpt;
  document.getElementById("fieldContent").value = article.content || "";
  document.getElementById("fieldCategory").value = article.category;
  document.getElementById("fieldDate").value = article.date;
  document.getElementById("fieldReadTime").value = article.readTime;
  document.getElementById("fieldFeatured").checked = !!article.featured;
  document.getElementById("formTitle").textContent = "Editar artigo";
  document.getElementById("submitBtn").textContent = "Guardar alterações";
  document.getElementById("cancelEditBtn").hidden = false;
  document.getElementById("articleForm").scrollIntoView({ behavior: "smooth", block: "start" });
}

function handleFormSubmit(e) {
  e.preventDefault();

  const data = {
    title: document.getElementById("fieldTitle").value.trim(),
    excerpt: document.getElementById("fieldExcerpt").value.trim(),
    content: document.getElementById("fieldContent").value.trim(),
    category: document.getElementById("fieldCategory").value,
    date: document.getElementById("fieldDate").value,
    readTime: document.getElementById("fieldReadTime").value.trim(),
    featured: document.getElementById("fieldFeatured").checked,
  };

  if (!data.title || !data.excerpt || !data.content || !data.category || !data.date || !data.readTime) {
    showToast("Preenche todos os campos antes de guardar.");
    return;
  }

  if (editingId) {
    const idx = draftArticles.findIndex((a) => a.id === editingId);
    if (idx !== -1) draftArticles[idx] = { ...draftArticles[idx], ...data };
    showToast("Artigo atualizado.");
  } else {
    draftArticles.push({ id: generateId(), ...data });
    showToast("Artigo adicionado.");
  }

  saveDraft();
  renderArticleList();
  resetForm();
}

function handleListClick(e) {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const id = btn.dataset.id;

  if (btn.dataset.action === "edit") {
    loadArticleIntoForm(id);
  }

  if (btn.dataset.action === "delete") {
    const article = draftArticles.find((a) => a.id === id);
    if (!article) return;
    if (!confirm(`Eliminar o artigo "${article.title}"? Esta ação não pode ser desfeita.`)) return;
    draftArticles = draftArticles.filter((a) => a.id !== id);
    saveDraft();
    renderArticleList();
    if (editingId === id) resetForm();
    showToast("Artigo eliminado.");
  }
}

// ---- Exportar / Importar ----
function buildArticlesFileContent(list) {
  const sorted = pulsoSortedArticles(list);
  const entries = sorted.map((a) => {
    return (
      "  {\n" +
      `    id: ${JSON.stringify(a.id)},\n` +
      `    title: ${JSON.stringify(a.title)},\n` +
      `    excerpt: ${JSON.stringify(a.excerpt)},\n` +
      `    category: ${JSON.stringify(a.category)},\n` +
      `    readTime: ${JSON.stringify(a.readTime)},\n` +
      `    date: ${JSON.stringify(a.date)},\n` +
      `    featured: ${a.featured ? "true" : "false"},\n` +
      `    content: ${JSON.stringify(a.content || "")}\n` +
      "  }"
    );
  });
  return (
    "// Artigos do blogue Pulso.\n" +
    "// Gerado pelo painel de gestão (admin.html).\n" +
    "window.PULSO_ARTICLES = [\n" +
    entries.join(",\n") +
    "\n];\n"
  );
}

function handleExport() {
  const content = buildArticlesFileContent(draftArticles);
  const blob = new Blob([content], { type: "text/javascript" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "articles.js";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("Ficheiro descarregado. Substitui data/articles.js no teu projeto.");
}

function handleImport(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = reader.result;
      const match = text.match(/window\.PULSO_ARTICLES\s*=\s*(\[[\s\S]*\]);/);
      if (!match) throw new Error("formato inesperado");
      // eslint-disable-next-line no-eval
      const imported = eval(match[1]);
      if (!Array.isArray(imported)) throw new Error("não é uma lista");
      draftArticles = imported;
      saveDraft();
      renderArticleList();
      showToast(`${imported.length} artigos importados.`);
    } catch (err) {
      showToast("Não foi possível ler este ficheiro.");
      console.error(err);
    }
  };
  reader.readAsText(file);
  e.target.value = "";
}

function handleReset() {
  if (!confirm("Repor o conteúdo original? Isto descarta o rascunho guardado neste navegador.")) return;
  draftArticles = JSON.parse(JSON.stringify(window.PULSO_ARTICLES || []));
  saveDraft();
  renderArticleList();
  resetForm();
  showToast("Conteúdo reposto ao original do ficheiro.");
}

// ---- Arranque ----
document.addEventListener("DOMContentLoaded", () => {
  draftArticles = loadDraft();
  const ok = populateCategorySelects();

  if (!ok) {
    const statusEl = document.getElementById("draftStatus");
    if (statusEl) {
      statusEl.textContent =
        "⚠ Não foi possível carregar as categorias. Confirma que a pasta 'data' " +
        "(com categories.js e articles.js) está ao lado de admin.html, dentro da mesma pasta do site.";
      statusEl.classList.add("is-dirty");
    }
    return;
  }

  resetForm();
  renderArticleList();
  updateStatus();

  document.getElementById("articleForm").addEventListener("submit", handleFormSubmit);
  document.getElementById("cancelEditBtn").addEventListener("click", resetForm);
  document.getElementById("articleList").addEventListener("click", handleListClick);
  document.getElementById("filterCategory").addEventListener("change", renderArticleList);
  document.getElementById("exportBtn").addEventListener("click", handleExport);
  document.getElementById("importInput").addEventListener("change", handleImport);
  document.getElementById("resetBtn").addEventListener("click", handleReset);
});
