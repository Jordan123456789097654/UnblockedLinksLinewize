const {
  initShell,
  openUrlInAboutBlank,
  sendDiscordReport,
  sendQuickStatusPing,
  showToast,
  escapeHtml
} = window.SiteApp;

const PINNED_STORAGE_KEY = "directory_pinned_urls";
const VIEW_STORAGE_KEY = "directory_view_mode";

const state = {
  config: null,
  activeCategory: "all",
  activeTag: "all",
  searchQuery: "",
  viewMode: localStorage.getItem(VIEW_STORAGE_KEY) || "grid",
  pinnedUrls: loadPinnedUrls(),
  linkChecks: new Map(),
  quickVotes: new Map(),
  isCheckingAll: false,
  lastFocusedTrigger: null
};

const elements = {
  title: document.getElementById("site-title"),
  subtitle: document.getElementById("site-subtitle"),
  focusBadge: document.getElementById("focus-badge"),
  focusBadgeText: document.getElementById("focus-badge-text"),
  linewizeGuide: document.getElementById("linewize-guide"),
  guideTitle: document.getElementById("guide-title"),
  guideSummaryText: document.getElementById("guide-summary-text"),
  guideTipsGrid: document.getElementById("guide-tips-grid"),
  openReportBtn: document.getElementById("open-report-btn"),
  searchInput: document.getElementById("search-input"),
  checkLinksBtn: document.getElementById("check-links-btn"),
  checkLinksLabel: document.getElementById("check-links-label"),
  randomLinkBtn: document.getElementById("random-link-btn"),
  viewGridBtn: document.getElementById("view-grid-btn"),
  viewListBtn: document.getElementById("view-list-btn"),
  resultsCount: document.getElementById("results-count"),
  testSummary: document.getElementById("test-summary"),
  testerNote: document.getElementById("tester-note"),
  clearFiltersBtn: document.getElementById("clear-filters-btn"),
  categoryTabs: document.getElementById("category-tabs"),
  tagFilters: document.getElementById("tag-filters"),
  statusRegion: document.getElementById("status-region"),
  categoriesContainer: document.getElementById("categories-container"),
  reportModal: document.getElementById("report-modal"),
  closeReportBtn: document.getElementById("close-report-btn"),
  cancelReportBtn: document.getElementById("cancel-report-btn"),
  reportForm: document.getElementById("report-form"),
  reportType: document.getElementById("report-type"),
  reportSiteName: document.getElementById("report-site-name"),
  reportSiteNameError: document.getElementById("report-site-name-error"),
  reportSiteUrl: document.getElementById("report-site-url"),
  reportSiteUrlError: document.getElementById("report-site-url-error"),
  reportDetails: document.getElementById("report-details"),
  reportStatus: document.getElementById("report-status"),
  submitReportBtn: document.getElementById("submit-report-btn")
};

function loadPinnedUrls() {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function savePinnedUrls() {
  try {
    localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(Array.from(state.pinnedUrls)));
  } catch {
    // Ignore storage quota errors
  }
}

async function init() {
  const skeletonTimer = setTimeout(showSkeletons, 150);

  try {
    state.config = await initShell("directory");
    clearTimeout(skeletonTimer);
    elements.statusRegion.innerHTML = "";

    applySiteMeta(state.config.site || {});
    renderLinewizeGuide(state.config.linewizeGuide);
    syncViewButtons();
    bindEvents();
    render();
  } catch (err) {
    clearTimeout(skeletonTimer);
    showLoadError(err.message);
  }
}

function showSkeletons() {
  elements.categoriesContainer.innerHTML = `
    <div class="skeleton-grid" aria-hidden="true">
      <div class="skeleton-card"><div class="skeleton-line w-50"></div><div class="skeleton-line w-80"></div><div class="skeleton-line w-60"></div></div>
      <div class="skeleton-card"><div class="skeleton-line w-50"></div><div class="skeleton-line w-80"></div><div class="skeleton-line w-60"></div></div>
      <div class="skeleton-card"><div class="skeleton-line w-50"></div><div class="skeleton-line w-80"></div><div class="skeleton-line w-60"></div></div>
    </div>
  `;
}

function showLoadError(details) {
  elements.categoriesContainer.innerHTML = "";
  elements.statusRegion.innerHTML = `
    <div class="banner banner-danger" role="alert">
      <div><strong>Unable to load the directory.</strong> Serve this folder with a local server or GitHub Pages so <code>config.json</code> can be fetched.</div>
      <div class="banner-details">${escapeHtml(details)}</div>
      <div>
        <button class="btn btn-secondary" type="button" id="retry-load-btn">Retry</button>
      </div>
    </div>
  `;

  document.getElementById("retry-load-btn").addEventListener("click", () => {
    elements.statusRegion.innerHTML = "";
    init();
  });
}

function applySiteMeta(site) {
  elements.title.textContent = site.title || "Linewize Unblocked Directory";
  elements.subtitle.textContent = site.subtitle || "";

  if (site.filterFocus) {
    elements.focusBadgeText.textContent = `${site.filterFocus} focus`;
    elements.focusBadge.hidden = false;
  }
}

function renderLinewizeGuide(guide) {
  if (!guide) return;

  elements.guideTitle.textContent = guide.title || "Linewize Network Guide";
  elements.guideSummaryText.textContent = guide.summary || "";
  elements.guideTipsGrid.innerHTML = (guide.tips || [])
    .map(
      (tip) => `
      <div class="guide-tip">
        <h3 class="guide-tip-title">${escapeHtml(tip.label)}</h3>
        <p class="guide-tip-detail">${escapeHtml(tip.detail)}</p>
      </div>
    `
    )
    .join("");

  elements.linewizeGuide.hidden = false;
}

function bindEvents() {
  elements.searchInput.addEventListener("input", (event) => {
    state.searchQuery = event.target.value.trim().toLowerCase();
    renderCategories();
  });

  elements.clearFiltersBtn.addEventListener("click", clearAllFilters);
  elements.checkLinksBtn.addEventListener("click", checkVisibleLinks);
  elements.randomLinkBtn.addEventListener("click", openRandomVisibleLink);

  elements.viewGridBtn.addEventListener("click", () => setViewMode("grid"));
  elements.viewListBtn.addEventListener("click", () => setViewMode("list"));

  document.addEventListener("keydown", handleGlobalKeydown);

  elements.openReportBtn.addEventListener("click", () => {
    openReportModal(null, elements.openReportBtn);
  });
  elements.closeReportBtn.addEventListener("click", closeReportModal);
  elements.cancelReportBtn.addEventListener("click", closeReportModal);

  elements.reportModal.addEventListener("click", (event) => {
    if (event.target === elements.reportModal) {
      closeReportModal();
    }
  });

  elements.reportSiteName.addEventListener("blur", () =>
    validateField(elements.reportSiteName, elements.reportSiteNameError, "Enter the site name.")
  );
  elements.reportSiteUrl.addEventListener("blur", validateUrlField);
  elements.reportForm.addEventListener("submit", handleReportSubmit);
}

function setViewMode(mode) {
  state.viewMode = mode;
  try {
    localStorage.setItem(VIEW_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors
  }
  syncViewButtons();
  renderCategories();
}

function syncViewButtons() {
  const isGrid = state.viewMode === "grid";
  elements.viewGridBtn.classList.toggle("active", isGrid);
  elements.viewGridBtn.setAttribute("aria-pressed", String(isGrid));
  elements.viewListBtn.classList.toggle("active", !isGrid);
  elements.viewListBtn.setAttribute("aria-pressed", String(!isGrid));
}

function handleGlobalKeydown(event) {
  const modalOpen = !elements.reportModal.hidden;

  if (modalOpen) {
    if (event.key === "Escape") {
      event.preventDefault();
      closeReportModal();
      return;
    }
    if (event.key === "Tab") {
      trapModalFocus(event);
    }
    return;
  }

  const isTyping =
    document.activeElement &&
    ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);

  if (event.key === "/" && !isTyping) {
    event.preventDefault();
    elements.searchInput.focus();
  }
}

function getAllLinks() {
  const categories = state.config?.categories || [];
  const all = [];
  for (const cat of categories) {
    for (const link of cat.links || []) {
      all.push({ ...link, categoryId: cat.id, categoryName: cat.name });
    }
  }
  return all;
}

function isLinkPinned(link) {
  return Boolean(link.pinned) || state.pinnedUrls.has(link.url);
}

function getPinnedLinks() {
  const seen = new Set();
  const pinned = [];
  for (const link of getAllLinks()) {
    if (isLinkPinned(link) && !seen.has(link.url)) {
      seen.add(link.url);
      pinned.push(link);
    }
  }
  return pinned;
}

function getFilteredCategories() {
  const categories = state.config?.categories || [];
  const query = state.searchQuery;
  const result = [];

  if (state.activeCategory === "all" || state.activeCategory === "pinned") {
    const pinnedLinks = getPinnedLinks().filter(
      (link) =>
        matchesTag(link, state.activeTag) &&
        matchesSearch(link, { name: link.categoryName }, query)
    );
    if (pinnedLinks.length > 0) {
      result.push({
        id: "pinned",
        name: "Pinned",
        description: "Featured sites and links you starred for your Wi-Fi.",
        links: pinnedLinks
      });
    }
    if (state.activeCategory === "pinned") {
      return result;
    }
  }

  for (const cat of categories) {
    if (state.activeCategory !== "all" && cat.id !== state.activeCategory) continue;
    const links = (cat.links || []).filter(
      (link) => matchesTag(link, state.activeTag) && matchesSearch(link, cat, query)
    );
    if (links.length > 0) {
      result.push({ ...cat, links });
    }
  }

  return result;
}

function getVisibleUniqueLinks() {
  const seen = new Set();
  const list = [];
  for (const cat of getFilteredCategories()) {
    for (const link of cat.links) {
      if (!seen.has(link.url)) {
        seen.add(link.url);
        list.push(link);
      }
    }
  }
  return list;
}

async function checkSingleUrl(url, timeoutMs = 4500) {
  state.linkChecks.set(url, { status: "checking" });
  renderCategories();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = performance.now();

  try {
    await fetch(url, {
      method: "GET",
      mode: "no-cors",
      cache: "no-store",
      signal: controller.signal
    });
    const ms = Math.round(performance.now() - start);
    state.linkChecks.set(url, { status: "reachable", ms });
  } catch (err) {
    if (err.name === "AbortError") {
      state.linkChecks.set(url, { status: "timeout" });
    } else {
      state.linkChecks.set(url, { status: "unreachable" });
    }
  } finally {
    clearTimeout(timer);
  }
}

async function checkVisibleLinks() {
  if (state.isCheckingAll) return;

  const links = getVisibleUniqueLinks();
  if (links.length === 0) return;

  state.isCheckingAll = true;
  elements.checkLinksBtn.disabled = true;
  elements.testerNote.hidden = false;

  let completed = 0;
  const batchSize = 5;

  for (let i = 0; i < links.length; i += batchSize) {
    const batch = links.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (link) => {
        await checkSingleUrl(link.url);
        completed += 1;
        elements.checkLinksLabel.textContent = `Checking ${completed}/${links.length}...`;
      })
    );
    renderCategories();
  }

  state.isCheckingAll = false;
  elements.checkLinksBtn.disabled = false;
  elements.checkLinksLabel.textContent = "Check availability";
  updateTestSummary();
  showToast(`Finished checking ${links.length} links.`, "success");
}

function updateTestSummary() {
  const visible = getVisibleUniqueLinks();
  let reachable = 0;
  let failed = 0;

  for (const link of visible) {
    const res = state.linkChecks.get(link.url);
    if (!res) continue;
    if (res.status === "reachable") reachable += 1;
    if (res.status === "unreachable" || res.status === "timeout") failed += 1;
  }

  if (reachable + failed === 0) {
    elements.testSummary.hidden = true;
    return;
  }

  elements.testSummary.textContent = `${reachable} reachable · ${failed} blocked or timed out`;
  elements.testSummary.hidden = false;
}

function openRandomVisibleLink() {
  const visible = getVisibleUniqueLinks();
  if (visible.length === 0) {
    showToast("No visible links to open.", "danger");
    return;
  }

  const reachable = visible.filter((link) => state.linkChecks.get(link.url)?.status === "reachable");
  const pool = reachable.length > 0 ? reachable : visible;
  const pick = pool[Math.floor(Math.random() * pool.length)];

  window.open(pick.url, "_blank", "noopener,noreferrer");
  showToast(`Opened ${pick.name}.`, "success");
}

function togglePin(url) {
  if (state.pinnedUrls.has(url)) {
    state.pinnedUrls.delete(url);
  } else {
    state.pinnedUrls.add(url);
  }
  savePinnedUrls();
  renderTabs();
  renderCategories();
}

function render() {
  renderTabs();
  renderTagFilters();
  renderCategories();
}

function renderTabs() {
  const categories = state.config?.categories || [];
  const totalLinks = categories.reduce((sum, cat) => sum + (cat.links?.length || 0), 0);

  elements.categoryTabs.innerHTML = "";
  elements.categoryTabs.appendChild(createTabButton("all", "All", totalLinks));

  const pinnedCount = getPinnedLinks().length;
  if (pinnedCount > 0) {
    elements.categoryTabs.appendChild(createTabButton("pinned", "Pinned", pinnedCount));
  }

  for (const cat of categories) {
    const count = cat.links?.length || 0;
    elements.categoryTabs.appendChild(createTabButton(cat.id, cat.name, count));
  }
}

function createTabButton(id, label, count) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `tab-btn${state.activeCategory === id ? " active" : ""}`;
  btn.innerHTML = `<span>${escapeHtml(label)}</span><span class="tab-count">${count}</span>`;

  btn.addEventListener("click", () => {
    state.activeCategory = id;
    renderTabs();
    renderCategories();
  });

  return btn;
}

function renderTagFilters() {
  const categories = state.config?.categories || [];
  const tagSet = new Set();

  for (const cat of categories) {
    for (const link of cat.links || []) {
      for (const tag of link.tags || []) {
        tagSet.add(tag);
      }
    }
  }

  elements.tagFilters.innerHTML = "";
  if (tagSet.size === 0) return;

  elements.tagFilters.appendChild(createTagChip("all", "All tags"));
  for (const tag of Array.from(tagSet)) {
    elements.tagFilters.appendChild(createTagChip(tag, tag));
  }
}

function createTagChip(value, label) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `tag-chip${state.activeTag === value ? " active" : ""}`;
  btn.textContent = label;

  btn.addEventListener("click", () => {
    state.activeTag = value;
    renderTagFilters();
    renderCategories();
  });

  return btn;
}

function renderCategories() {
  const categories = state.config?.categories || [];
  const totalCount = categories.reduce((sum, cat) => sum + (cat.links?.length || 0), 0);
  const filteredCategories = getFilteredCategories();
  const visibleCount = getVisibleUniqueLinks().length;

  elements.resultsCount.textContent = `Showing ${visibleCount} of ${totalCount}`;
  updateTestSummary();

  const hasActiveFilters =
    state.activeCategory !== "all" || state.activeTag !== "all" || state.searchQuery !== "";
  elements.clearFiltersBtn.hidden = !hasActiveFilters;

  elements.categoriesContainer.innerHTML = "";

  if (filteredCategories.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-card";
    empty.innerHTML = `
      <p>No sites match your current filters.</p>
      <button class="btn btn-primary" type="button" id="empty-clear-btn">Clear filters</button>
    `;
    elements.categoriesContainer.appendChild(empty);
    document.getElementById("empty-clear-btn").addEventListener("click", clearAllFilters);
    return;
  }

  for (const cat of filteredCategories) {
    const section = document.createElement("section");
    section.className = "category-section";

    const header = document.createElement("div");
    header.className = "category-header";
    header.innerHTML = `
      <h2 class="category-title">${escapeHtml(cat.name)}</h2>
      ${cat.description ? `<p class="category-desc">${escapeHtml(cat.description)}</p>` : ""}
    `;

    section.appendChild(header);

    if (state.viewMode === "list") {
      section.appendChild(createLinksTable(cat.links));
    } else {
      const grid = document.createElement("div");
      grid.className = "links-grid";
      for (const link of cat.links) {
        grid.appendChild(createLinkCard(link));
      }
      section.appendChild(grid);
    }

    elements.categoriesContainer.appendChild(section);
  }
}

function clearAllFilters() {
  state.activeCategory = "all";
  state.activeTag = "all";
  state.searchQuery = "";
  elements.searchInput.value = "";
  render();
}

function createStatusBadgesHtml(link) {
  const parts = [];

  if (link.linewize) {
    const lwTone = getLinewizeTone(link.linewize);
    parts.push(
      `<span class="badge ${lwTone}"><span class="badge-dot" aria-hidden="true"></span>Linewize: ${escapeHtml(link.linewize)}</span>`
    );
  }

  const check = state.linkChecks.get(link.url);
  if (check) {
    if (check.status === "checking") {
      parts.push(`<span class="badge badge-info badge-pulse"><span class="badge-dot" aria-hidden="true"></span>Checking...</span>`);
    } else if (check.status === "reachable") {
      parts.push(`<span class="badge badge-success"><span class="badge-dot" aria-hidden="true"></span>Reachable (${check.ms}ms)</span>`);
    } else if (check.status === "timeout") {
      parts.push(`<span class="badge badge-warning"><span class="badge-dot" aria-hidden="true"></span>Timed out</span>`);
    } else {
      parts.push(`<span class="badge badge-danger"><span class="badge-dot" aria-hidden="true"></span>Blocked / Unreachable</span>`);
    }
  }

  return parts.join("");
}

function createLinkCard(link) {
  const card = document.createElement("article");
  card.className = "link-card";
  const isOwnerPinned = Boolean(link.pinned);
  const isPinned = isLinkPinned(link);
  const vote = state.quickVotes.get(link.url);

  const badgesHtml = (link.tags || [])
    .map((tag) => {
      const tone = getBadgeTone(tag);
      return `<span class="badge ${tone}"><span class="badge-dot" aria-hidden="true"></span>${escapeHtml(tag)}</span>`;
    })
    .join("");

  const statusHtml = createStatusBadgesHtml(link);

  card.innerHTML = `
    <div>
      <a class="card-main" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">
        <div class="card-top">
          <h3 class="card-title">${escapeHtml(link.name)}</h3>
          <svg class="icon card-external" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="7" y1="17" x2="17" y2="7" />
            <polyline points="7 7 17 7 17 17" />
          </svg>
        </div>
        ${link.description ? `<p class="card-desc">${escapeHtml(link.description)}</p>` : ""}
        <div class="card-url-box" title="${escapeHtml(link.url)}">${escapeHtml(formatDisplayUrl(link.url))}</div>
      </a>
      ${statusHtml ? `<div class="card-status-row">${statusHtml}</div>` : ""}
    </div>
    <div class="card-footer">
      <div class="tags-row">${badgesHtml}</div>
      <div class="card-actions">
        <button class="card-action-btn pin-card-btn${isPinned ? " pinned" : ""}" type="button" aria-pressed="${isPinned}"${isOwnerPinned ? " disabled" : ""} title="${isOwnerPinned ? "Pinned by site owner" : isPinned ? "Unpin site" : "Pin site for your Wi-Fi"}">
          ${isPinned ? "Pinned" : "Pin"}
        </button>
        <button class="card-action-btn test-card-btn" type="button" title="Test if reachable on your network">
          Test
        </button>
        <button class="card-action-btn copy-card-btn" type="button" title="Copy link URL">
          Copy
        </button>
        <button class="card-action-btn cloak-card-btn" type="button" title="Open in about:blank tab">
          Cloak
        </button>
        <button class="card-action-btn quick-yes-btn${vote === "working" ? " voted-yes" : ""}" type="button"${vote ? " disabled" : ""} title="Send 1-click Working ping to Discord">
          Works
        </button>
        <button class="card-action-btn quick-no-btn${vote === "blocked" ? " voted-no" : ""}" type="button"${vote ? " disabled" : ""} title="Send 1-click Blocked ping to Discord">
          Blocked
        </button>
        <button class="card-action-btn report-card-btn" type="button" title="Report broken or blocked link">
          Report
        </button>
      </div>
    </div>
  `;

  bindCardActions(card, link);
  return card;
}

function createLinksTable(links) {
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";

  const table = document.createElement("table");
  table.className = "links-table";
  table.innerHTML = `
    <thead>
      <tr>
        <th>Site</th>
        <th>URL</th>
        <th>Linewize</th>
        <th>Availability</th>
        <th>Actions</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;

  const tbody = table.querySelector("tbody");

  for (const link of links) {
    const isOwnerPinned = Boolean(link.pinned);
    const isPinned = isLinkPinned(link);
    const vote = state.quickVotes.get(link.url);
    const tr = document.createElement("tr");
    const lwBadge = link.linewize
      ? `<span class="badge ${getLinewizeTone(link.linewize)}"><span class="badge-dot" aria-hidden="true"></span>${escapeHtml(link.linewize)}</span>`
      : "—";

    const check = state.linkChecks.get(link.url);
    let liveBadge = `<span class="results-count">Not tested</span>`;
    if (check) {
      if (check.status === "checking") {
        liveBadge = `<span class="badge badge-info badge-pulse"><span class="badge-dot" aria-hidden="true"></span>Checking...</span>`;
      } else if (check.status === "reachable") {
        liveBadge = `<span class="badge badge-success"><span class="badge-dot" aria-hidden="true"></span>Reachable (${check.ms}ms)</span>`;
      } else if (check.status === "timeout") {
        liveBadge = `<span class="badge badge-warning"><span class="badge-dot" aria-hidden="true"></span>Timed out</span>`;
      } else {
        liveBadge = `<span class="badge badge-danger"><span class="badge-dot" aria-hidden="true"></span>Blocked</span>`;
      }
    }

    tr.innerHTML = `
      <td>
        <a class="table-link" href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.name)}</a>
      </td>
      <td><div class="table-url" title="${escapeHtml(link.url)}">${escapeHtml(formatDisplayUrl(link.url))}</div></td>
      <td>${lwBadge}</td>
      <td>${liveBadge}</td>
      <td>
        <div class="card-actions">
          <button class="card-action-btn pin-card-btn${isPinned ? " pinned" : ""}" type="button"${isOwnerPinned ? " disabled" : ""} title="${isOwnerPinned ? "Pinned by site owner" : isPinned ? "Unpin site" : "Pin site for your Wi-Fi"}">${isPinned ? "Pinned" : "Pin"}</button>
          <button class="card-action-btn test-card-btn" type="button">Test</button>
          <button class="card-action-btn copy-card-btn" type="button">Copy</button>
          <button class="card-action-btn cloak-card-btn" type="button">Cloak</button>
          <button class="card-action-btn quick-yes-btn${vote === "working" ? " voted-yes" : ""}" type="button"${vote ? " disabled" : ""}>Works</button>
          <button class="card-action-btn quick-no-btn${vote === "blocked" ? " voted-no" : ""}" type="button"${vote ? " disabled" : ""}>Blocked</button>
          <button class="card-action-btn report-card-btn" type="button">Report</button>
        </div>
      </td>
    `;

    bindCardActions(tr, link);
    tbody.appendChild(tr);
  }

  wrap.appendChild(table);
  return wrap;
}

function bindCardActions(container, link) {
  container.querySelector(".pin-card-btn").addEventListener("click", () => {
    togglePin(link.url);
  });

  container.querySelector(".test-card-btn").addEventListener("click", async () => {
    elements.testerNote.hidden = false;
    await checkSingleUrl(link.url);
    renderCategories();
  });

  container.querySelector(".copy-card-btn").addEventListener("click", () => {
    copyLinkUrl(link.url, link.name);
  });

  container.querySelector(".cloak-card-btn").addEventListener("click", () => {
    openUrlInAboutBlank(link.url);
  });

  container.querySelector(".quick-yes-btn").addEventListener("click", () => {
    handleQuickVote(link, "working");
  });

  container.querySelector(".quick-no-btn").addEventListener("click", () => {
    handleQuickVote(link, "blocked");
  });

  const reportBtn = container.querySelector(".report-card-btn");
  reportBtn.addEventListener("click", () => {
    openReportModal(
      { type: "Broken / Blocked on Linewize", name: link.name, url: link.url },
      reportBtn
    );
  });
}

async function handleQuickVote(link, status) {
  if (state.quickVotes.has(link.url)) return;
  state.quickVotes.set(link.url, status);
  renderCategories();

  try {
    await sendQuickStatusPing({
      status,
      siteName: link.name,
      siteUrl: link.url
    });
    showToast(
      status === "working"
        ? `Confirmed ${link.name} working on Discord.`
        : `Reported ${link.name} blocked on Discord.`,
      "success"
    );
  } catch (err) {
    state.quickVotes.delete(link.url);
    renderCategories();
    showToast(err.message, "danger", true);
  }
}

function getLinewizeTone(status) {
  const key = String(status || "").toLowerCase();
  if (key === "unblocked" || key === "verified") return "badge-success";
  if (key === "mixed" || key === "untested") return "badge-warning";
  if (key === "blocked") return "badge-danger";
  return "";
}

function getBadgeTone(tag) {
  const key = String(tag || "").toLowerCase();
  if (key === "fast" || key === "working" || key === "linewize") return "badge-success";
  if (key === "new") return "badge-info";
  if (key === "slow") return "badge-warning";
  if (key === "down" || key === "blocked") return "badge-danger";
  return "";
}

async function copyLinkUrl(url, name) {
  try {
    await navigator.clipboard.writeText(url);
    showToast(`Copied link for ${name}.`, "success");
  } catch {
    showToast("Could not copy link to clipboard.", "danger", true);
  }
}

function openReportModal(prefill = null, triggerEl = null) {
  state.lastFocusedTrigger = triggerEl || document.activeElement;
  elements.reportForm.reset();
  clearFieldError(elements.reportSiteName, elements.reportSiteNameError);
  clearFieldError(elements.reportSiteUrl, elements.reportSiteUrlError);
  elements.reportStatus.hidden = true;

  if (prefill) {
    elements.reportType.value = prefill.type || "Broken / Blocked on Linewize";
    elements.reportSiteName.value = prefill.name || "";
    elements.reportSiteUrl.value = prefill.url || "";
  }

  elements.reportModal.hidden = false;
  elements.reportSiteName.focus();
}

function closeReportModal() {
  elements.reportModal.hidden = true;
  if (state.lastFocusedTrigger && typeof state.lastFocusedTrigger.focus === "function") {
    state.lastFocusedTrigger.focus();
  }
}

function trapModalFocus(event) {
  const focusable = elements.reportModal.querySelectorAll(
    'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])'
  );
  if (focusable.length === 0) return;

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function validateField(input, errorEl, message) {
  if (!input.value.trim()) {
    input.classList.add("input-invalid");
    input.setAttribute("aria-describedby", errorEl.id);
    errorEl.textContent = message;
    errorEl.hidden = false;
    return false;
  }
  clearFieldError(input, errorEl);
  return true;
}

function validateUrlField() {
  const value = elements.reportSiteUrl.value.trim();
  try {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Invalid protocol");
    }
    clearFieldError(elements.reportSiteUrl, elements.reportSiteUrlError);
    return true;
  } catch {
    elements.reportSiteUrl.classList.add("input-invalid");
    elements.reportSiteUrl.setAttribute("aria-describedby", elements.reportSiteUrlError.id);
    elements.reportSiteUrlError.textContent = "Enter a valid URL starting with https:// or http://.";
    elements.reportSiteUrlError.hidden = false;
    return false;
  }
}

function clearFieldError(input, errorEl) {
  input.classList.remove("input-invalid");
  input.removeAttribute("aria-describedby");
  errorEl.hidden = true;
  errorEl.textContent = "";
}

async function handleReportSubmit(event) {
  event.preventDefault();

  const nameValid = validateField(elements.reportSiteName, elements.reportSiteNameError, "Enter the site name.");
  const urlValid = validateUrlField();
  if (!nameValid || !urlValid) return;

  elements.submitReportBtn.disabled = true;
  elements.submitReportBtn.textContent = "Sending...";

  try {
    await sendDiscordReport({ reportType, siteName, siteUrl, details });
    closeReportModal();
    showToast("Report sent. Thanks for helping keep the Linewize list updated.", "success");
  } catch (err) {
    showReportStatus(`Could not send report (${err.message}).`, true);
  } finally {
    elements.submitReportBtn.disabled = false;
    elements.submitReportBtn.textContent = "Send report";
  }
}

function showReportStatus(message, isError) {
  elements.reportStatus.textContent = message;
  elements.reportStatus.className = `banner ${isError ? "banner-danger" : "banner-success"}`;
  elements.reportStatus.hidden = false;
}

function matchesTag(link, activeTag) {
  if (activeTag === "all") return true;
  return (link.tags || []).includes(activeTag);
}

function matchesSearch(link, category, query) {
  if (!query) return true;

  const haystack = [
    link.name,
    link.description,
    link.url,
    link.linewize,
    category.name,
    ...(link.tags || [])
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

function formatDisplayUrl(url) {
  return String(url || "").replace(/^https?:\/\//, "").replace(/\/$/, "");
}

init();
