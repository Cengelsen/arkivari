const ARCHIVE_ORDER = [
  ["pending", "Pending", "#5b9fd4"],
  ["leased", "Leased", "#7b8cff"],
  ["archived", "Archived", "#3d9a6a"],
  ["cached", "Cached", "#2d8a5a"],
  ["deferred", "Deferred (demo)", "#c9a227"],
  ["skipped_robots", "Skipped robots", "#8b9bb4"],
  ["failed", "Failed", "#d45b5b"],
];

const LINK_COLORS = {
  ok: "#3d9a6a",
  redirected: "#5b9fd4",
  forbidden: "#c9a227",
  auth_required: "#c9a227",
  not_found: "#8b9bb4",
  soft_404: "#a67c52",
  rate_limited: "#d45b5b",
  server_error: "#d45b5b",
  network_error: "#d45b5b",
  pending: "#7b8cff",
  gone: "#8b9bb4",
};

async function loadSnapshot() {
  const res = await fetch("snapshot.json", { cache: "no-store" });
  if (!res.ok) throw new Error(`snapshot.json: ${res.status}`);
  return res.json();
}

function fmt(n) {
  return new Intl.NumberFormat().format(n ?? 0);
}

function pct(used, limit) {
  if (!limit) return 0;
  return Math.min(100, Math.round((used / limit) * 100));
}

function sumArchive(a) {
  return ARCHIVE_ORDER.reduce((s, [k]) => s + (a[k] ?? 0), 0);
}

function renderQuota(quota) {
  const el = document.getElementById("quota-card");
  const p = pct(quota.used_today, quota.daily_limit);
  el.innerHTML = `
    <div><strong>SPN quota today</strong></div>
    <div>${fmt(quota.used_today)} / ${fmt(quota.daily_limit)} captures</div>
    <div class="quota-bar"><div class="quota-fill" style="width:${p}%"></div></div>
  `;
}

function renderKpis(data) {
  const t = data.totals;
  const queue = (t.archive?.pending ?? 0) + (t.archive?.leased ?? 0);
  const kpis = [
    ["Queue depth", queue, "pending + leased"],
    ["URLs discovered", t.discovered, "after dedupe"],
    ["Archive eligible", t.includable, "crawl-check OK class"],
    ["Domains", data.domains.length, "in this snapshot"],
  ];
  const el = document.getElementById("kpis");
  el.innerHTML = kpis
    .map(
      ([label, val, hint]) =>
        `<article class="kpi"><strong>${fmt(val)}</strong><span>${label}</span><span>${hint}</span></article>`,
    )
    .join("");
}

function renderFunnel(archive, noteEl, noteText) {
  const total = Math.max(sumArchive(archive), 1);
  const el = document.getElementById("archive-funnel");
  el.innerHTML = ARCHIVE_ORDER.map(([key, label, color]) => {
    const n = archive[key] ?? 0;
    const w = Math.round((n / total) * 100);
    return `
      <div class="funnel-row">
        <span>${label}</span>
        <div class="track"><div class="fill" style="width:${w}%;background:${color}"></div></div>
        <span class="count">${fmt(n)}</span>
      </div>`;
  }).join("");
  noteEl.textContent = noteText;
}

function renderLinkBars(linkStatus) {
  const entries = Object.entries(linkStatus || {}).sort((a, b) => b[1] - a[1]);
  const max = entries[0]?.[1] || 1;
  const el = document.getElementById("link-bars");
  el.innerHTML = entries
    .map(([status, n]) => {
      const w = Math.round((n / max) * 100);
      const c = LINK_COLORS[status] || "#5b9fd4";
      return `
        <div class="bar-row">
          <span>${status}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${w}%;background:${c}"></div></div>
          <span class="count">${fmt(n)}</span>
        </div>`;
    })
    .join("");
}

function crawlLabel(d) {
  const parts = [];
  if (d.crawl_capped) parts.push('<span class="pill cap">capped</span>');
  if (d.crawl_interrupted) parts.push('<span class="pill">interrupted</span>');
  if (parts.length === 0) parts.push('<span class="pill">complete</span>');
  return parts.join(" ");
}

function renderTable(domains, onSelect) {
  const tbody = document.querySelector("#domain-table tbody");
  tbody.innerHTML = domains
    .map(
      (d) => `
      <tr data-host="${d.host}">
        <td><strong>${d.host}</strong></td>
        <td>${fmt(d.discovered)}</td>
        <td>${fmt(d.includable)}</td>
        <td>${fmt(d.archive?.pending)}</td>
        <td>${crawlLabel(d)}</td>
        <td>${fmt(d.throttle?.total ?? 0)}</td>
        <td>sitemap ${fmt(d.source?.sitemap)} · crawl ${fmt(d.source?.crawl)} · ${fmt(d.edge_count)} edges</td>
      </tr>`,
    )
    .join("");
  tbody.querySelectorAll("tr").forEach((row) => {
    row.addEventListener("click", () => onSelect(row.dataset.host));
  });
}

function renderDetail(domain) {
  const panel = document.getElementById("domain-detail");
  panel.classList.remove("hidden");
  document.getElementById("detail-title").textContent = domain.host;
  const httpLines = Object.entries(domain.http_codes || {})
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([code, n]) => `<dd>${code}: ${fmt(n)}</dd>`)
    .join("");
  const linkLines = Object.entries(domain.link_status || {})
    .sort((a, b) => b[1] - a[1])
    .map(([s, n]) => `<dd>${s}: ${fmt(n)}</dd>`)
    .join("");

  document.getElementById("detail-grid").innerHTML = `
    <dl class="mini-list">
      <dt>Max pages</dt><dd>${fmt(domain.max_pages)}</dd>
      <dt>Sitemap / crawl found (run)</dt><dd>${fmt(domain.sitemap_found)} / ${fmt(domain.crawl_found)}</dd>
      <dt>Throttle (429-like)</dt><dd>${fmt(domain.throttle?.total)} (rate limit ${fmt(domain.throttle?.rate_limited)})</dd>
      <dt>Last crawl (snapshot)</dt><dd>${new Date(domain.last_crawl_at).toLocaleString()}</dd>
    </dl>
    <div>
      <h3>Link status</h3>
      <dl class="mini-list">${linkLines || "<dd>—</dd>"}</dl>
    </div>
    <div>
      <h3>HTTP codes</h3>
      <dl class="mini-list">${httpLines || "<dd>—</dd>"}</dl>
    </div>
  `;
}

function main() {
  loadSnapshot()
    .then((data) => {
      const when = new Date(data.generated_at).toLocaleString();
      document.getElementById("subtitle").textContent = `Snapshot: ${when}`;
      document.getElementById("footer-note").textContent =
        data.demo_note || "";

      renderQuota(data.quota);
      renderKpis(data);
      renderFunnel(
        data.totals.archive,
        document.getElementById("archive-note"),
        "Totals across domains.",
      );
      renderLinkBars(data.totals.link_status);
      if (typeof initNetworkGraph === "function") {
        initNetworkGraph(data.domains);
      }

      renderTable(data.domains, (host) => {
        const d = data.domains.find((x) => x.host === host);
        document.querySelectorAll("#domain-table tbody tr").forEach((tr) => {
          tr.classList.toggle("selected", tr.dataset.host === host);
        });
        if (d) renderDetail(d);
        if (typeof highlightNetworkGraph === "function") {
          highlightNetworkGraph(host);
        }
      });

      document.getElementById("detail-close").addEventListener("click", () => {
        document.getElementById("domain-detail").classList.add("hidden");
        document
          .querySelectorAll("#domain-table tbody tr")
          .forEach((tr) => tr.classList.remove("selected"));
      });
    })
    .catch((err) => {
      document.getElementById("subtitle").textContent =
        `Failed to load snapshot.json — ${err.message}. Run statsdemo from repo root.`;
    });
}

main();