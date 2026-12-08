/** Link-network view (vis-network) from snapshot domain edges. */
(function () {
  let network = null;
  let snapshotDomains = [];

  function shortLabel(url, host) {
    try {
      const u = new URL(url);
      const path = u.pathname === "/" ? "/" : u.pathname;
      if (u.hostname === host || u.hostname === `www.${host}`) {
        const label = path.length > 42 ? path.slice(0, 39) + "…" : path;
        return label || "/";
      }
      return u.hostname + (path.length > 24 ? path.slice(0, 21) + "…" : path);
    } catch {
      return url.length > 40 ? url.slice(0, 37) + "…" : url;
    }
  }

  function buildGraph(domain, showExternal) {
    const edges = domain.edges || [];
    const host = domain.host;
    const filtered = edges.filter((e) => showExternal || !e.cross_origin);
    const nodeIds = new Map();
    let i = 0;
    const ensure = (url) => {
      if (!nodeIds.has(url)) {
        nodeIds.set(url, String(i++));
      }
      return nodeIds.get(url);
    };

    const visNodes = [];
    const visEdges = [];
    for (const e of filtered) {
      ensure(e.from);
      ensure(e.to);
    }
    for (const [url, id] of nodeIds) {
      visNodes.push({
        id,
        label: shortLabel(url, host),
        title: url,
        shape: "dot",
        size: 12,
      });
    }
    filtered.forEach((e, idx) => {
      visEdges.push({
        id: String(idx),
        from: ensure(e.from),
        to: ensure(e.to),
        arrows: "to",
        color: e.cross_origin
          ? { color: "#c9a227", opacity: 0.7 }
          : { color: "#5b9fd4", opacity: 0.85 },
        width: e.cross_origin ? 1 : 1.5,
      });
    });

    return { nodes: visNodes, edges: visEdges, filteredCount: filtered.length };
  }

  function renderGraph(domain, showExternal) {
    const container = document.getElementById("graph-canvas");
    const meta = document.getElementById("graph-meta");
    if (!domain || !domain.edge_count) {
      meta.textContent =
        "No HTML crawl edges for this domain (sitemap-only or empty crawl).";
      if (network) {
        network.destroy();
        network = null;
      }
      container.innerHTML = "";
      return;
    }

    const { nodes, edges, filteredCount } = buildGraph(domain, showExternal);
    meta.textContent = `${filteredCount} directed edges · ${nodes.length} nodes · drag to explore`;

    const data = {
      nodes: new vis.DataSet(nodes),
      edges: new vis.DataSet(edges),
    };
    const options = {
      physics: {
        stabilization: { iterations: 120 },
        barnesHut: { gravitationalConstant: -8000, springLength: 120 },
      },
      interaction: { hover: true, tooltipDelay: 120 },
      edges: { smooth: { type: "dynamic" } },
    };

    if (network) {
      network.destroy();
    }
    network = new vis.Network(container, data, options);
  }

  window.initNetworkGraph = function (domains) {
    snapshotDomains = domains || [];
    const sel = document.getElementById("graph-domain");
    const ext = document.getElementById("graph-external");
    sel.innerHTML = snapshotDomains
      .map(
        (d) =>
          `<option value="${d.host}">${d.host} (${d.edge_count} edges)</option>`,
      )
      .join("");

    const pick = () => {
      const host = sel.value;
      const domain = snapshotDomains.find((d) => d.host === host);
      renderGraph(domain, ext.checked);
    };

    sel.addEventListener("change", pick);
    ext.addEventListener("change", pick);
    pick();
  };

  window.highlightNetworkGraph = function (host) {
    const sel = document.getElementById("graph-domain");
    if (host && [...sel.options].some((o) => o.value === host)) {
      sel.value = host;
      sel.dispatchEvent(new Event("change"));
    }
  };
})();