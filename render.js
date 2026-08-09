// ============================================================
// Motor de conteúdo do Pulso.
// Lê window.PULSO_CATEGORIES e window.PULSO_ARTICLES
// (definidos em data/categories.js e data/articles.js)
// e desenha os artigos nas páginas.
// ============================================================

const PULSO_MONTHS_PT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function pulsoFormatDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${day} ${PULSO_MONTHS_PT[month - 1]} ${year}`;
}

function pulsoGetCategory(key) {
  return (window.PULSO_CATEGORIES || []).find((c) => c.key === key);
}

function pulsoSortedArticles(list) {
  return [...list].sort((a, b) => (a.date < b.date ? 1 : -1));
}

function pulsoCardHTML(article, { feature = false } = {}) {
  const cat = pulsoGetCategory(article.category);
  if (!cat) return "";
  const href = `article.html?id=${encodeURIComponent(article.id)}`;

  if (feature) {
    return `
      <a class="card card-feature" href="${href}" style="--c: var(${cat.colorVar})">
        <div class="card-media" aria-hidden="true"></div>
        <div class="card-body">
          <span class="tag"><span class="tag-pulse"></span>${cat.name}</span>
          <h3>${article.title}</h3>
          <p>${article.excerpt}</p>
          <div class="card-meta">
            <span>${article.readTime}</span>
            <span class="dot">·</span>
            <span>${pulsoFormatDate(article.date)}</span>
          </div>
        </div>
      </a>`;
  }

  return `
    <a class="card" href="${href}" style="--c: var(${cat.colorVar})">
      <div class="card-body">
        <span class="tag"><span class="tag-pulse"></span>${cat.name}</span>
        <h3>${article.title}</h3>
        <p>${article.excerpt}</p>
        <div class="card-meta">
          <span>${article.readTime}</span>
          <span class="dot">·</span>
          <span>${pulsoFormatDate(article.date)}</span>
        </div>
      </div>
    </a>`;
}

// ---- Homepage ----
function pulsoRenderHome() {
  const grid = document.getElementById("articlesGrid");
  if (!grid) return;

  const all = pulsoSortedArticles(window.PULSO_ARTICLES || []);
  if (all.length === 0) {
    grid.innerHTML = `<p class="empty-note">Ainda não há artigos publicados. Adicione o primeiro no painel de gestão.</p>`;
    return;
  }

  const featured = all.find((a) => a.featured) || all[0];
  const rest = all.filter((a) => a.id !== featured.id).slice(0, 4);

  grid.innerHTML = pulsoCardHTML(featured, { feature: true }) + rest.map((a) => pulsoCardHTML(a)).join("");
}

// ---- Página de categoria ----
function pulsoRenderCategory(categoryKey) {
  const grid = document.getElementById("categoryArticlesGrid");
  const countEl = document.getElementById("categoryCount");
  if (!grid) return;

  const items = pulsoSortedArticles((window.PULSO_ARTICLES || []).filter((a) => a.category === categoryKey));

  if (countEl) {
    countEl.textContent = `${items.length} ${items.length === 1 ? "artigo publicado" : "artigos publicados"}`;
  }

  if (items.length === 0) {
    grid.innerHTML = `<p class="empty-note">Ainda não há artigos nesta categoria. Adicione o primeiro no painel de gestão.</p>`;
    return;
  }

  grid.innerHTML = items.map((a) => pulsoCardHTML(a)).join("");

  const noteEl = document.getElementById("archiveNote");
  if (noteEl) {
    const cat = pulsoGetCategory(categoryKey);
    noteEl.textContent = `Estamos a publicar novos artigos sobre ${cat ? cat.name.toLowerCase() : "este tema"} regularmente.`;
  }
}

// ---- Página de artigo individual ----
function pulsoGetArticleIdFromURL() {
  const params = new URLSearchParams(window.location.search);
  return params.get("id");
}

function pulsoRenderArticle() {
  const container = document.getElementById("articleContainer");
  if (!container) return;

  const id = pulsoGetArticleIdFromURL();
  const article = (window.PULSO_ARTICLES || []).find((a) => a.id === id);

  if (!article) {
    container.innerHTML = `
      <div class="article-not-found">
        <p class="eyebrow">Artigo não encontrado</p>
        <h1>Este artigo já não está disponível.</h1>
        <a href="index.html" class="btn btn-primary">Voltar à página inicial</a>
      </div>`;
    document.title = "Artigo não encontrado — Pulso";
    return;
  }

  const cat = pulsoGetCategory(article.category);
  const colorVar = cat ? `var(${cat.colorVar})` : "var(--text-muted)";
  document.title = `${article.title} — Pulso`;

  const paragraphs = (article.content || article.excerpt)
    .split(/\n{2,}/)
    .map((p) => `<p>${p.trim()}</p>`)
    .join("\n");

  container.style.setProperty("--c", colorVar);
  container.innerHTML = `
    <p class="eyebrow">
      <span class="pillar-pulse" aria-hidden="true"></span>
      <a href="${cat ? cat.key + '.html' : 'index.html'}">${cat ? cat.name : article.category}</a>
    </p>
    <h1 class="article-title">${article.title}</h1>
    <div class="article-meta">
      <span>${article.readTime}</span>
      <span class="dot">·</span>
      <span>${pulsoFormatDate(article.date)}</span>
    </div>
    <div class="article-body">
      ${paragraphs}
    </div>
  `;

  renderRelatedArticles(article);
}

function renderRelatedArticles(currentArticle) {
  const relatedGrid = document.getElementById("relatedGrid");
  if (!relatedGrid) return;

  const related = pulsoSortedArticles(
    (window.PULSO_ARTICLES || []).filter(
      (a) => a.category === currentArticle.category && a.id !== currentArticle.id
    )
  ).slice(0, 3);

  if (related.length === 0) {
    document.getElementById("relatedSection")?.setAttribute("hidden", "");
    return;
  }

  relatedGrid.innerHTML = related.map((a) => pulsoCardHTML(a)).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page;
  if (page === "home") pulsoRenderHome();
  if (page === "category") pulsoRenderCategory(document.body.dataset.category);
  if (page === "article") pulsoRenderArticle();
});
