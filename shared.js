window.SiteApp = (() => {
  let cachedConfig = null;

  const NAV_ITEMS = [
    { id: "directory", label: "Directory", href: "index.html" },
    { id: "linewize", label: "Linewize Guide", href: "linewize.html" },
    { id: "tools", label: "Tools", href: "tools.html" },
    { id: "submit", label: "Submit & Report", href: "submit.html" },
    { id: "changelog", label: "Changelog", href: "changelog.html" },
    { id: "about", label: "About", href: "about.html" },
    { id: "terms", label: "Terms", href: "terms.html" }
  ];

  async function loadConfig() {
    if (cachedConfig) return cachedConfig;
    const response = await fetch("config.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} while loading config.json`);
    }
    cachedConfig = await response.json();
    return cachedConfig;
  }

  function applyTabMeta(site) {
    document.title = site.tabTitle || site.title || "Google Docs";
    const favicon = document.getElementById("favicon");
    if (site.tabIcon && favicon) {
      favicon.href = site.tabIcon;
    }
  }

  function renderTopNav(activePage, site) {
    const headerMount = document.getElementById("top-nav-mount");
    if (!headerMount) return;

    const brandTitle = site.title || "Linewize Unblocked Directory";
    const panicKey = site.panicKey || "Escape";
    const keyLabel = panicKey === "Escape" ? "Esc" : panicKey;

    const linksHtml = NAV_ITEMS.map((item) => {
      const isCurrent = item.id === activePage;
      return `<a class="nav-link${isCurrent ? " active" : ""}" href="${item.href}"${isCurrent ? ' aria-current="page"' : ""}>${escapeHtml(item.label)}</a>`;
    }).join("");

    headerMount.innerHTML = `
      <nav class="top-bar" aria-label="Primary navigation">
        <div class="top-bar-inner">
          <div class="top-bar-left">
            <a class="brand-link" href="index.html">
              <span class="brand-name">${escapeHtml(brandTitle)}</span>
            </a>
            <div class="nav-links-desktop">${linksHtml}</div>
          </div>

          <div class="top-bar-actions">
            <button id="nav-cloak-btn" class="btn btn-primary" type="button" title="Open this page inside an about:blank tab">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                <polyline points="15 3 21 3 21 9" />
                <line x1="10" y1="14" x2="21" y2="3" />
              </svg>
              <span>Open in about:blank</span>
            </button>
            <button id="nav-panic-btn" class="btn btn-danger" type="button" title="Immediately redirect to safe page">
              <span>Panic (${escapeHtml(keyLabel)})</span>
            </button>
            <button id="mobile-menu-btn" class="btn-icon mobile-menu-btn" type="button" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="Open menu">
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <div id="mobile-nav-drawer" class="mobile-nav-drawer" hidden>
          ${linksHtml}
        </div>
      </nav>
    `;

    document.getElementById("nav-cloak-btn").addEventListener("click", () => {
      openUrlInAboutBlank(window.location.href);
    });
    document.getElementById("nav-panic-btn").addEventListener("click", triggerPanic);

    const mobileBtn = document.getElementById("mobile-menu-btn");
    const mobileDrawer = document.getElementById("mobile-nav-drawer");
    mobileBtn.addEventListener("click", () => {
      const open = mobileDrawer.hidden;
      mobileDrawer.hidden = !open;
      mobileBtn.setAttribute("aria-expanded", String(open));
    });
  }

  function renderAnnouncementBanner(announcement) {
    const mount = document.getElementById("top-nav-mount");
    if (!mount || !announcement || !announcement.enabled || !announcement.text) return;

    const dismissKey = `dismissed_announcement_${announcement.id || "default"}`;
    try {
      if (localStorage.getItem(dismissKey) === "1") return;
    } catch {
      // Ignore storage errors
    }

    const tone = ["info", "success", "warning", "danger"].includes(announcement.tone)
      ? announcement.tone
      : "info";

    const linkHtml =
      announcement.linkLabel && announcement.linkUrl
        ? ` <a class="inline-link announcement-link" href="${escapeHtml(announcement.linkUrl)}">${escapeHtml(announcement.linkLabel)}</a>`
        : "";

    const banner = document.createElement("div");
    banner.className = `announcement-bar announcement-${tone}`;
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Site announcement");
    banner.innerHTML = `
      <div class="announcement-inner">
        <div class="announcement-text">
          <span class="badge-dot" aria-hidden="true"></span>
          <span>${escapeHtml(announcement.text)}${linkHtml}</span>
        </div>
        <button class="btn-icon announcement-close" type="button" aria-label="Dismiss announcement">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    `;

    banner.querySelector(".announcement-close").addEventListener("click", () => {
      try {
        localStorage.setItem(dismissKey, "1");
      } catch {
        // Ignore storage errors
      }
      banner.remove();
    });

    mount.prepend(banner);
  }

  function renderFooter(site) {
    const footerEl = document.getElementById("site-footer");
    if (!footerEl) return;

    const repoUrl = site.githubRepoUrl?.trim();
    const repoLink = repoUrl
      ? ` · <a class="inline-link" href="${escapeHtml(repoUrl)}" target="_blank" rel="noopener noreferrer">GitHub</a>`
      : "";
    const legalLinks = [
      `<a class="inline-link" href="terms.html">Terms of Use</a>`,
      `<a class="inline-link" href="privacy.html">Privacy Policy</a>`,
      `<a class="inline-link" href="dmca.html">DMCA &amp; Removal</a>`
    ].join(" · ");

    footerEl.innerHTML = `${escapeHtml(site.footer || "")} · ${legalLinks}${repoLink}`;
  }

  function bindGlobalPanic() {
    document.addEventListener("keydown", (event) => {
      const modal = document.getElementById("report-modal");
      if (modal && !modal.hidden) return;

      const isTyping =
        document.activeElement &&
        ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);

      const panicKey = cachedConfig?.site?.panicKey || "Escape";
      if (isTyping && panicKey.length === 1) return;

      if (event.key.toLowerCase() === panicKey.toLowerCase()) {
        event.preventDefault();
        triggerPanic();
      }
    });
  }

  function triggerPanic() {
    const panicUrl = cachedConfig?.site?.panicUrl || "https://docs.google.com";
    window.location.replace(panicUrl);
  }

  function openUrlInAboutBlank(targetUrl) {
    const site = cachedConfig?.site || {};
    const cloakTitle = site.cloakTitle || "Google Docs";
    const cloakIconPath = site.cloakIcon || "favicon.png";
    const absoluteIconUrl = new URL(cloakIconPath, window.location.href).href;

    const win = window.open("about:blank", "_blank");
    if (!win) {
      showToast("Popup blocked. Allow popups for this site to open in about:blank.", "danger", true);
      return;
    }

    const doc = win.document;
    doc.open();
    doc.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(cloakTitle)}</title>
  <link rel="icon" type="image/png" href="${escapeHtml(absoluteIconUrl)}" />
  <style>
    html, body, iframe {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      border: none;
      overflow: hidden;
    }
  </style>
</head>
<body>
  <iframe src="${escapeHtml(targetUrl)}" allowfullscreen></iframe>
</body>
</html>`);
    doc.close();
  }

  async function sendDiscordReport({ reportType, siteName, siteUrl, details }) {
    const webhookUrl = cachedConfig?.site?.discordWebhookUrl?.trim();
    if (!webhookUrl) {
      throw new Error("No Discord webhook URL is configured. Add discordWebhookUrl in config.json.");
    }

    const isBroken = reportType.startsWith("Broken");
    const payload = {
      username: "Linewize Directory Bot",
      embeds: [
        {
          title: isBroken ? "Linewize Link Report" : "New Linewize Site Suggestion",
          color: isBroken ? 14752840 : 1920728,
          fields: [
            { name: "Site Name", value: siteName, inline: true },
            { name: "Type", value: reportType, inline: true },
            { name: "URL", value: siteUrl },
            { name: "Details", value: details || "No extra details provided." }
          ],
          timestamp: new Date().toISOString()
        }
      ]
    };

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Discord returned HTTP ${response.status}`);
    }
  }

  async function sendQuickStatusPing({ status, siteName, siteUrl }) {
    const webhookUrl = cachedConfig?.site?.discordWebhookUrl?.trim();
    if (!webhookUrl) {
      throw new Error("No Discord webhook URL is configured in config.json.");
    }

    const isWorking = status === "working";
    const payload = {
      username: "Linewize Quick Feedback",
      embeds: [
        {
          title: isWorking ? "Confirmed Working on Linewize" : "Reported Blocked on Linewize",
          color: isWorking ? 1020045 : 14752840,
          fields: [
            { name: "Site Name", value: siteName, inline: true },
            { name: "Status", value: isWorking ? "Working" : "Blocked", inline: true },
            { name: "URL", value: siteUrl }
          ],
          timestamp: new Date().toISOString()
        }
      ]
    };

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`Discord returned HTTP ${response.status}`);
    }
  }

  function showToast(message, tone = "success", persist = false) {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className = "toast-container";
      container.setAttribute("aria-live", "polite");
      container.setAttribute("aria-atomic", "true");
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast toast-${tone}`;
    toast.innerHTML = `
      <span>${escapeHtml(message)}</span>
      <button class="btn-icon" type="button" aria-label="Dismiss notification">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    `;

    const remove = () => toast.remove();
    toast.querySelector("button").addEventListener("click", remove);
    container.appendChild(toast);

    if (!persist) {
      setTimeout(remove, 4000);
    }
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  async function initShell(activePage) {
    const config = await loadConfig();
    const site = config.site || {};
    applyTabMeta(site);
    renderTopNav(activePage, site);
    renderAnnouncementBanner(config.announcement);
    renderFooter(site);
    bindGlobalPanic();
    return config;
  }

  return {
    initShell,
    loadConfig,
    openUrlInAboutBlank,
    triggerPanic,
    sendDiscordReport,
    sendQuickStatusPing,
    showToast,
    escapeHtml
  };
})();
