import { COLLECTIONS, inferCollection } from './catalog.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const TOPIC_DISPLAY_MAP = {
  ai: 'AI',
  api: 'API',
  bom: 'BoM',
  diy: 'DIY',
  epub: 'EPUB',
  lds: 'LDS',
  ml: 'ML',
  nlp: 'NLP',
  pdf: 'PDF',
};

function formatTopic(topic) {
  return String(topic || '')
    .trim()
    .toLowerCase()
    .split(/[-_\s]+/)
    .map((part) => TOPIC_DISPLAY_MAP[part] || (part.charAt(0).toUpperCase() + part.slice(1)))
    .join(' ');
}

function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)} MB`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)} KB`;
  return `${num} B`;
}

function formatShortDate(isoDate) {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val !== undefined && val !== null) {
      node.setAttribute(key, String(val));
    }
  }
  return node;
}

function createTooltipController(tooltipEl) {
  let currentOpts = { preferSide: 'right', centerY: false };

  const show = (event, title, lines = [], options = {}) => {
    if (!tooltipEl) return;
    currentOpts = {
      preferSide: options.preferSide || 'right',
      centerY: Boolean(options.centerY),
    };
    tooltipEl.replaceChildren();

    const heading = document.createElement('div');
    heading.className = 'tooltip-title';
    heading.textContent = title;
    tooltipEl.appendChild(heading);

    for (const line of lines) {
      const row = document.createElement('div');
      row.className = 'tooltip-line';
      row.textContent = line;
      tooltipEl.appendChild(row);
    }

    tooltipEl.hidden = false;
    move(event);
  };

  const move = (event) => {
    if (!tooltipEl || tooltipEl.hidden) return;
    const pad = 16;
    const rect = tooltipEl.getBoundingClientRect();
    let x;
    if (currentOpts.preferSide === 'left') {
      x = event.clientX - rect.width - pad;
      if (x < 8) {
        x = event.clientX + pad;
      }
    } else {
      x = event.clientX + pad;
      if (x + rect.width > window.innerWidth - 10) {
        x = event.clientX - rect.width - pad;
      }
    }

    let y = currentOpts.centerY ? event.clientY - rect.height / 2 : event.clientY + pad;
    if (y + rect.height > window.innerHeight - 10) {
      y = currentOpts.centerY ? window.innerHeight - rect.height - 10 : event.clientY - rect.height - pad;
    }
    tooltipEl.style.left = `${Math.max(8, x)}px`;
    tooltipEl.style.top = `${Math.max(8, y)}px`;
  };

  const hide = () => {
    if (tooltipEl) tooltipEl.hidden = true;
  };

  return { show, move, hide };
}

function renderKpis(container, analytics, siteCount) {
  if (!container) return;
  container.replaceChildren();

  const summary = analytics?.summary || {};
  const cards = [
    {
      label: 'Live Static Sites',
      value: String(summary.live_sites_count ?? siteCount ?? 0),
      detail: `${summary.public_owned_repos ?? siteCount ?? 0} public owned repos`,
    },
    {
      label: '12-Month Contributions',
      value: String(summary.contributions_12m ?? 0),
      detail: `${summary.active_days_12m ?? 0} active days in past year`,
    },
    {
      label: 'Owned Repo Commits',
      value: String(summary.total_commits_owned ?? 0),
      detail: 'Across default branches',
    },
    {
      label: 'Source Languages',
      value: String(summary.languages_count ?? 0),
      detail: `${formatBytes(summary.total_code_bytes || 0)} authored code`,
    },
  ];

  for (const item of cards) {
    const card = document.createElement('div');
    card.className = 'kpi-card';

    const label = document.createElement('div');
    label.className = 'kpi-label';
    label.textContent = item.label;

    const value = document.createElement('div');
    value.className = 'kpi-value';
    value.textContent = item.value;

    const detail = document.createElement('div');
    detail.className = 'kpi-detail';
    detail.textContent = item.detail;

    card.append(label, value, detail);
    container.appendChild(card);
  }
}

function buildNetworkModel(sites, analytics) {
  const width = 960;
  const height = 540;
  const nodes = [];
  const edges = [];
  const nodeMap = new Map();

  const langCounts = new Map();
  const catCounts = new Map();

  const getSiteLangs = (site) =>
    (site.languages && site.languages.length
      ? site.languages
      : site.language
        ? [String(site.language).split('(')[0].trim()]
        : []
    )
      .filter((lang) => lang && lang !== 'Rich Text Format')
      .slice(0, 3);

  for (const site of sites) {
    const colId = inferCollection(site);
    catCounts.set(colId, (catCounts.get(colId) || 0) + 1);
    for (const lang of getSiteLangs(site)) {
      langCounts.set(lang, (langCounts.get(lang) || 0) + 1);
    }
  }

  const activeCategories = COLLECTIONS.filter((col) => (catCounts.get(col.id) || 0) > 0);
  const coreLanguages = Array.from(langCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([lang]) => lang);

  const langColorLookup = new Map(
    (analytics?.languages || []).map((l) => [l.name, l.color])
  );

  // Left cluster: curated Category hubs, anchored strictly in the left zone.
  const catYMin = 86;
  const catYMax = 486;
  const catNodeMap = new Map();
  activeCategories.forEach((col, idx) => {
    const count = catCounts.get(col.id) || 0;
    const t = activeCategories.length > 1 ? idx / (activeCategories.length - 1) : 0.5;
    const y = catYMin + t * (catYMax - catYMin);
    const arc = Math.sin(t * Math.PI);
    const x = 108 + arc * 30;
    const node = {
      id: `domain:${col.id}`,
      kind: 'domain',
      rawKey: col.id,
      label: col.label,
      color: col.color,
      x,
      y,
      vx: 0,
      vy: 0,
      r: Math.max(12, Math.min(18, 10 + Math.sqrt(count) * 2)),
      degree: 0,
    };
    nodes.push(node);
    nodeMap.set(node.id, node);
    catNodeMap.set(col.id, node);
  });

  // Right cluster: top 6 Languages (initially placed; ordered by barycenter below).
  const langNodeMap = new Map();
  coreLanguages.forEach((lang, idx) => {
    const t = coreLanguages.length > 1 ? idx / (coreLanguages.length - 1) : 0.5;
    const y = 86 + t * 400;
    const node = {
      id: `lang:${lang}`,
      kind: 'language',
      rawKey: lang,
      label: lang,
      color: langColorLookup.get(lang) || '#f59e0b',
      x: 845,
      y,
      vx: 0,
      vy: 0,
      r: 13,
      degree: 0,
    };
    nodes.push(node);
    nodeMap.set(node.id, node);
    langNodeMap.set(lang, node);
  });

  // Center cluster: seed projects grouped by their Category band in staggered columns.
  const catRank = new Map(activeCategories.map((col, idx) => [col.id, idx]));
  const groupedSites = [...sites].sort((a, b) => {
    const cA = catRank.get(inferCollection(a)) ?? 99;
    const cB = catRank.get(inferCollection(b)) ?? 99;
    if (cA !== cB) return cA - cB;
    return String(a.title || a.name).localeCompare(String(b.title || b.name));
  });

  const projectNodes = [];
  const zoneXMin = 292;
  const zoneXMax = 692;
  const zoneYMin = 58;
  const zoneYMax = 506;
  const cols = 4;
  const rows = Math.max(1, Math.ceil(groupedSites.length / cols));
  const colStep = (zoneXMax - zoneXMin - 20) / Math.max(1, cols - 1);
  const rowStep = (zoneYMax - zoneYMin - 4) / Math.max(1, rows - 1);

  groupedSites.forEach((site, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const staggerX = row % 2 === 1 ? 18 : -10;
    const seedX = Math.max(zoneXMin, Math.min(zoneXMax, zoneXMin + 10 + col * colStep + staggerX));
    const seedY = Math.max(zoneYMin, Math.min(zoneYMax, zoneYMin + 2 + row * rowStep));
    const commits = Number(site.commits || 1);
    const radius = Math.max(6.8, Math.min(12.2, 6 + Math.sqrt(commits) * 0.78));
    const colId = inferCollection(site);

    const node = {
      id: `site:${site.name}`,
      kind: 'project',
      rawKey: site.name,
      label: site.title || site.name,
      site,
      categoryId: colId,
      x: seedX,
      y: seedY,
      vx: 0,
      vy: 0,
      r: radius,
      degree: 0,
    };
    nodes.push(node);
    projectNodes.push(node);
    nodeMap.set(node.id, node);

    const catNode = catNodeMap.get(colId);
    if (catNode) {
      edges.push({ source: node.id, target: catNode.id, kind: 'domains' });
    }

    for (const lang of getSiteLangs(site)) {
      const langNode = langNodeMap.get(lang);
      if (langNode) {
        edges.push({ source: node.id, target: langNode.id, kind: 'languages' });
      }
    }
  });

  for (const edge of edges) {
    const a = nodeMap.get(edge.source);
    const b = nodeMap.get(edge.target);
    if (a) a.degree += 1;
    if (b) b.degree += 1;
  }

  // Size language hubs by degree.
  for (const langNode of langNodeMap.values()) {
    langNode.r = Math.max(12, Math.min(17, 10 + Math.sqrt(langNode.degree) * 1.3));
  }

  // Build adjacency lookups for fast barycentric pulls.
  const projectLangTargets = new Map();
  for (const pNode of projectNodes) {
    projectLangTargets.set(pNode.id, []);
  }
  for (const edge of edges) {
    if (edge.kind === 'languages' && projectLangTargets.has(edge.source)) {
      projectLangTargets.get(edge.source).push(nodeMap.get(edge.target));
    }
  }

  // Order right-side language hubs by average connected project Y to minimize crossings.
  const langOrder = Array.from(langNodeMap.values()).map((langNode) => {
    const connected = edges
      .filter((e) => e.kind === 'languages' && e.target === langNode.id)
      .map((e) => nodeMap.get(e.source))
      .filter(Boolean);
    const avgY = connected.length
      ? connected.reduce((acc, n) => acc + n.y, 0) / connected.length
      : langNode.y;
    return { node: langNode, avgY };
  });
  langOrder.sort((a, b) => a.avgY - b.avgY || a.node.label.localeCompare(b.node.label));
  langOrder.forEach(({ node }, idx) => {
    const t = langOrder.length > 1 ? idx / (langOrder.length - 1) : 0.5;
    const y = 86 + t * 400;
    const arc = Math.sin(t * Math.PI);
    node.x = 858 - arc * 26;
    node.y = y;
  });

  // Relax ONLY project nodes so Category & Language hubs remain firmly anchored in their clusters.
  const iterations = 140;
  const rx = 86;
  const ry = 32;
  const centerX = (zoneXMin + zoneXMax) / 2;

  for (let step = 0; step < iterations; step += 1) {
    const alpha = 1 - step / iterations;

    // Elliptical label-aware repulsion between project nodes.
    for (let i = 0; i < projectNodes.length; i += 1) {
      const a = projectNodes[i];
      for (let j = i + 1; j < projectNodes.length; j += 1) {
        const b = projectNodes[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) {
          dx = 1;
          dy = 0.5;
        }
        const nx = dx / rx;
        const ny = dy / ry;
        const normDist = Math.sqrt(nx * nx + ny * ny);
        if (normDist < 1) {
          const strength = (1 - normDist) * 0.55;
          const pushX = (nx / normDist) * rx * strength;
          const pushY = (ny / normDist) * ry * strength;
          a.vx -= pushX * 0.22;
          a.vy -= pushY * 0.28;
          b.vx += pushX * 0.22;
          b.vy += pushY * 0.28;
        }
      }
    }

    // Gentle vertical barycentric pull toward connected Category (0.7) & Languages (0.3).
    for (const pNode of projectNodes) {
      const catNode = catNodeMap.get(pNode.categoryId);
      const langs = projectLangTargets.get(pNode.id) || [];
      const catY = catNode ? catNode.y : height / 2;
      const langY = langs.length
        ? langs.reduce((acc, n) => acc + n.y, 0) / langs.length
        : catY;
      const targetY = langs.length ? catY * 0.7 + langY * 0.3 : catY;

      pNode.vy += (targetY - pNode.y) * 0.032 * alpha;
      pNode.vx += (centerX - pNode.x) * 0.012 * alpha;

      pNode.vx *= 0.62;
      pNode.vy *= 0.62;
      pNode.x = Math.max(zoneXMin, Math.min(zoneXMax, pNode.x + pNode.vx));
      pNode.y = Math.max(zoneYMin, Math.min(zoneYMax, pNode.y + pNode.vy));
    }
  }

  return { nodes, edges, nodeMap, width, height };
}

function renderNetworkGraph(sites, analytics, tooltip, callbacks) {
  const svg = document.getElementById('network-svg');
  const modeGroup = document.getElementById('network-mode-group');
  const selectionBar = document.getElementById('network-selection');
  if (!svg) return;

  const model = buildNetworkModel(sites, analytics);
  const { width, height } = model;
  let activeMode = 'all';
  let hoveredId = null;
  let selectedId = null;
  let draggingNode = null;
  let dragMoved = false;

  const zonesLayer = svgEl('g', { class: 'network-zones', 'aria-hidden': 'true' });
  zonesLayer.append(
    svgEl('line', { x1: 236, y1: 34, x2: 236, y2: 524, class: 'net-zone-divider' }),
    svgEl('line', { x1: 746, y1: 34, x2: 746, y2: 524, class: 'net-zone-divider' })
  );
  const zoneHeaders = [
    [122, 'CATEGORIES'],
    [492, `LIVE PROJECTS (${sites.length})`],
    [846, 'LANGUAGES'],
  ];
  for (const [x, textLabel] of zoneHeaders) {
    const t = svgEl('text', {
      x,
      y: 22,
      'text-anchor': 'middle',
      class: 'net-zone-label',
    });
    t.textContent = textLabel;
    zonesLayer.appendChild(t);
  }

  const edgesLayer = svgEl('g', { class: 'network-edges' });
  const nodesLayer = svgEl('g', { class: 'network-nodes' });
  svg.replaceChildren(zonesLayer, edgesLayer, nodesLayer);

  const edgeEls = model.edges.map((edge) => {
    const path = svgEl('path', {
      class: `net-edge net-edge-${edge.kind}`,
    });
    edgesLayer.appendChild(path);
    return { edge, path };
  });

  const nodeEls = model.nodes.map((node) => {
    const group = svgEl('g', {
      class: `net-node net-node-${node.kind}`,
      tabindex: '0',
      role: 'button',
      'aria-label': `${node.label} (${node.kind === 'domain' ? 'category' : node.kind})`,
    });

    const circleAttrs = { r: node.r, cx: 0, cy: 0 };
    if (node.kind === 'language' && node.color) {
      circleAttrs.style = `--node-lang-color: ${node.color}`;
    } else if (node.kind === 'domain' && node.color) {
      circleAttrs.style = `--node-domain-color: ${node.color}`;
    }
    const circle = svgEl('circle', circleAttrs);

    const displayText =
      node.kind === 'project' && node.label.length > 21
        ? `${node.label.slice(0, 20).trimEnd()}…`
        : node.label;

    const text = svgEl('text', {
      x: 0,
      y: node.r + 12.5,
      'text-anchor': 'middle',
      class: 'net-label',
    });
    text.textContent = displayText;

    group.append(circle, text);
    nodesLayer.appendChild(group);
    return { node, group, circle, text };
  });

  function updatePositions() {
    for (const { edge, path } of edgeEls) {
      const a = model.nodeMap.get(edge.source);
      const b = model.nodeMap.get(edge.target);
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2;
      path.setAttribute(
        'd',
        `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} C ${mx.toFixed(1)} ${a.y.toFixed(1)}, ${mx.toFixed(1)} ${b.y.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
      );
    }
    for (const { node, group } of nodeEls) {
      group.setAttribute('transform', `translate(${node.x.toFixed(1)}, ${node.y.toFixed(1)})`);
    }
  }

  function isNodeVisible(node) {
    if (activeMode === 'domains' && node.kind === 'language') return false;
    if (activeMode === 'languages' && node.kind === 'domain') return false;
    return true;
  }

  function isEdgeVisible(edge) {
    return activeMode === 'all' || edge.kind === activeMode;
  }

  function updateHighlight() {
    const focusId = hoveredId || selectedId;
    const neighbors = new Set();
    if (focusId) {
      neighbors.add(focusId);
      for (const edge of model.edges) {
        if (!isEdgeVisible(edge)) continue;
        if (edge.source === focusId) neighbors.add(edge.target);
        if (edge.target === focusId) neighbors.add(edge.source);
      }
    }

    for (const { edge, path } of edgeEls) {
      const visible = isEdgeVisible(edge);
      path.style.display = visible ? '' : 'none';
      if (!visible) continue;
      const active =
        focusId && (edge.source === focusId || edge.target === focusId);
      path.classList.toggle('is-active', Boolean(active));
      path.classList.toggle('is-dimmed', Boolean(focusId && !active));
    }

    for (const { node, group } of nodeEls) {
      const visible = isNodeVisible(node);
      group.style.display = visible ? '' : 'none';
      if (!visible) continue;
      const isSelected = node.id === selectedId;
      const isNeighbor = !focusId || neighbors.has(node.id);
      group.classList.toggle('is-selected', isSelected);
      group.classList.toggle('is-dimmed', Boolean(focusId && !isNeighbor));
    }
  }

  function renderSelectionPanel(node) {
    if (!selectionBar) return;
    selectionBar.replaceChildren();

    if (!node) {
      const hint = document.createElement('p');
      hint.className = 'selection-hint';
      hint.textContent = 'Click any node in the graph to inspect connections or jump directly to matching projects.';
      selectionBar.appendChild(hint);
      return;
    }

    const info = document.createElement('div');
    info.className = 'selection-info';

    const title = document.createElement('strong');
    title.textContent = node.label;

    const meta = document.createElement('span');
    meta.className = 'selection-meta';

    const actions = document.createElement('div');
    actions.className = 'selection-actions';

    if (node.kind === 'project' && node.site) {
      const langs = (node.site.languages || []).join(', ') || node.site.language || 'Static';
      meta.textContent = ` · ${langs} · ${node.site.commits || 0} commits — ${node.site.description || ''}`;

      const openLink = document.createElement('a');
      openLink.className = 'btn-card-primary';
      openLink.href = node.site.url;
      openLink.target = '_blank';
      openLink.rel = 'noopener noreferrer';
      openLink.textContent = 'Open Site ↗';

      const sourceLink = document.createElement('a');
      sourceLink.className = 'btn btn-secondary btn-sm';
      sourceLink.href = node.site.html_url;
      sourceLink.target = '_blank';
      sourceLink.rel = 'noopener noreferrer';
      sourceLink.textContent = 'Source';

      actions.append(openLink, sourceLink);
    } else if (node.kind === 'domain') {
      const count = model.edges.filter((e) => e.target === node.id).length;
      meta.textContent = ` · Category Hub connecting ${count} live static projects`;

      const filterBtn = document.createElement('button');
      filterBtn.type = 'button';
      filterBtn.className = 'btn-card-primary';
      filterBtn.textContent = `Filter Projects in ${node.label} →`;
      filterBtn.addEventListener('click', () => {
        if (callbacks.onFilterCollection) {
          callbacks.onFilterCollection(node.rawKey);
        } else {
          callbacks.onFilterTopic?.(node.rawKey);
        }
      });
      actions.appendChild(filterBtn);
    } else if (node.kind === 'language') {
      const count = model.edges.filter((e) => e.target === node.id).length;
      meta.textContent = ` · Core Language used across ${count} live static sites`;

      const searchBtn = document.createElement('button');
      searchBtn.type = 'button';
      searchBtn.className = 'btn-card-primary';
      searchBtn.textContent = `Filter Projects using ${node.label} →`;
      searchBtn.addEventListener('click', () => {
        if (callbacks.onFilterLanguage) {
          callbacks.onFilterLanguage(node.rawKey);
        } else {
          callbacks.onSearchText?.(node.rawKey);
        }
      });
      actions.appendChild(searchBtn);
    }

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-secondary btn-sm';
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', () => {
      selectedId = null;
      updateHighlight();
      renderSelectionPanel(null);
    });
    actions.appendChild(clearBtn);

    info.append(title, meta);
    selectionBar.append(info, actions);
  }

  function clientToSvg(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const scaleX = width / Math.max(1, rect.width);
    const scaleY = height / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  for (const { node, group } of nodeEls) {
    group.addEventListener('pointerenter', (event) => {
      hoveredId = node.id;
      updateHighlight();
      const subtitle =
        node.kind === 'project'
          ? `${(node.site?.languages || []).join(', ') || node.site?.language || 'Static'} · ${node.site?.commits || 0} commits`
          : node.kind === 'domain'
            ? `Category Hub · ${node.degree} connected sites`
            : `Language · ${node.degree} connected sites`;
      const preferSide =
        node.kind === 'domain'
          ? 'left'
          : node.kind === 'language'
            ? 'right'
            : node.x < width / 2
              ? 'left'
              : 'right';
      tooltip.show(event, node.label, [subtitle, 'Click to inspect · Drag to reposition'], {
        preferSide,
        centerY: true,
      });
    });

    group.addEventListener('pointermove', (event) => tooltip.move(event));

    group.addEventListener('pointerleave', () => {
      hoveredId = null;
      updateHighlight();
      tooltip.hide();
    });

    group.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      draggingNode = node;
      dragMoved = false;
      group.setPointerCapture?.(event.pointerId);
    });

    group.addEventListener('pointermove', (event) => {
      if (draggingNode !== node) return;
      dragMoved = true;
      const pt = clientToSvg(event.clientX, event.clientY);
      node.x = Math.max(45, Math.min(915, pt.x));
      node.y = Math.max(42, Math.min(512, pt.y));
      updatePositions();
    });

    const endDrag = () => {
      if (draggingNode !== node) return;
      draggingNode = null;
      if (!dragMoved) {
        selectedId = selectedId === node.id ? null : node.id;
        updateHighlight();
        renderSelectionPanel(selectedId ? node : null);
      }
    };

    group.addEventListener('pointerup', endDrag);
    group.addEventListener('pointercancel', endDrag);

    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectedId = selectedId === node.id ? null : node.id;
        updateHighlight();
        renderSelectionPanel(selectedId ? node : null);
      }
    });
  }

  if (modeGroup) {
    modeGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMode = btn.dataset.mode || 'all';
        modeGroup.querySelectorAll('.seg-btn').forEach((b) => {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        if (selectedId && !isNodeVisible(model.nodeMap.get(selectedId))) {
          selectedId = null;
          renderSelectionPanel(null);
        }
        updateHighlight();
      });
    });
  }

  updatePositions();
  updateHighlight();
}

function getHeatLevel(count) {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 10) return 3;
  return 4;
}

function renderHeatmap(container, peakEl, analytics, tooltip) {
  if (!container) return;
  container.replaceChildren();

  const weeks = analytics?.calendar_weeks || [];
  const peak = analytics?.summary?.peak_day;
  if (peakEl && peak?.date) {
    peakEl.textContent = `Peak: ${peak.count} on ${formatShortDate(peak.date)}`;
  }

  if (!weeks.length) {
    const empty = document.createElement('p');
    empty.className = 'viz-sub';
    empty.textContent = 'Contribution calendar unavailable.';
    container.appendChild(empty);
    return;
  }

  const cell = 10;
  const gap = 3;
  const step = cell + gap;
  const leftMargin = 28;
  const topMargin = 18;
  const width = leftMargin + weeks.length * step + 4;
  const height = topMargin + 7 * step + 4;

  const svg = svgEl('svg', {
    viewBox: `0 0 ${width} ${height}`,
    width: String(width),
    height: String(height),
    class: 'heatmap-svg',
    role: 'img',
    'aria-label': '52-week GitHub contribution heatmap',
  });

  const dayLabels = [
    [1, 'Mon'],
    [3, 'Wed'],
    [5, 'Fri'],
  ];
  for (const [weekday, textLabel] of dayLabels) {
    const label = svgEl('text', {
      x: 0,
      y: topMargin + weekday * step + 8,
      class: 'axis-label',
    });
    label.textContent = textLabel;
    svg.appendChild(label);
  }

  const monthAbbr = {
    '01': 'Jan', '02': 'Feb', '03': 'Mar', '04': 'Apr',
    '05': 'May', '06': 'Jun', '07': 'Jul', '08': 'Aug',
    '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Dec',
  };
  let lastMonth = '';

  weeks.forEach((week, wIdx) => {
    const firstDate = week[0]?.[0];
    if (firstDate) {
      const m = firstDate.slice(5, 7);
      if (m !== lastMonth && wIdx > 0) {
        const mLabel = svgEl('text', {
          x: leftMargin + wIdx * step,
          y: 11,
          class: 'axis-label',
        });
        mLabel.textContent = monthAbbr[m] || m;
        svg.appendChild(mLabel);
      }
      lastMonth = m;
    }

    for (const [dateStr, count, weekday] of week) {
      const level = getHeatLevel(Number(count || 0));
      const rect = svgEl('rect', {
        x: leftMargin + wIdx * step,
        y: topMargin + Number(weekday || 0) * step,
        width: cell,
        height: cell,
        rx: 2,
        class: `heat-cell heat-${level}`,
      });

      rect.addEventListener('pointerenter', (event) => {
        const noun = count === 1 ? 'contribution' : 'contributions';
        tooltip.show(event, formatShortDate(dateStr), [`${count} ${noun}`]);
      });
      rect.addEventListener('pointermove', (event) => tooltip.move(event));
      rect.addEventListener('pointerleave', () => tooltip.hide());

      svg.appendChild(rect);
    }
  });

  container.appendChild(svg);
}

function renderMonthlyChart(container, analytics, tooltip) {
  if (!container) return;
  container.replaceChildren();

  const months = analytics?.monthly_contributions || [];
  if (!months.length) return;

  const counts = months.map((m) => Number(m.count || 0));
  const maxCount = Math.max(1, ...counts);
  const meanCount = counts.reduce((acc, v) => acc + v, 0) / counts.length;
  const width = 520;
  const height = 212;
  const padX = 12;
  const topY = 26;
  const baseY = 186;
  const plotH = baseY - topY;
  const slotW = (width - padX * 2) / months.length;
  const barW = Math.max(14, slotW - 10);

  const svg = svgEl('svg', {
    viewBox: `0 0 ${width} ${height}`,
    class: 'monthly-svg',
    role: 'img',
    'aria-label': 'Monthly GitHub contribution bar chart',
  });

  svg.appendChild(
    svgEl('line', {
      x1: padX,
      y1: baseY,
      x2: width - padX,
      y2: baseY,
      class: 'chart-baseline',
    })
  );

  const meanY = baseY - (meanCount / maxCount) * plotH;
  svg.appendChild(
    svgEl('line', {
      x1: padX,
      y1: meanY.toFixed(1),
      x2: width - padX,
      y2: meanY.toFixed(1),
      class: 'mean-ref-line',
    })
  );

  const meanText = svgEl('text', {
    x: width - padX,
    y: (meanY - 5).toFixed(1),
    'text-anchor': 'end',
    class: 'mean-ref-label',
  });
  meanText.textContent = `μ = ${meanCount.toFixed(1)}`;
  svg.appendChild(meanText);

  months.forEach((item, idx) => {
    const count = Number(item.count || 0);
    const barH = count > 0 ? Math.max(4, (count / maxCount) * plotH) : 2;
    const x = padX + idx * slotW + (slotW - barW) / 2;
    const y = baseY - barH;
    const isPeak = count === maxCount && count > 0;

    const bar = svgEl('rect', {
      x: x.toFixed(1),
      y: y.toFixed(1),
      width: barW.toFixed(1),
      height: barH.toFixed(1),
      rx: 3,
      class: `monthly-bar${isPeak ? ' is-peak' : ''}`,
    });

    if (count > 0) {
      const valText = svgEl('text', {
        x: (x + barW / 2).toFixed(1),
        y: (y - 5).toFixed(1),
        'text-anchor': 'middle',
        class: `monthly-val${isPeak ? ' is-peak' : ''}`,
      });
      valText.textContent = String(count);
      svg.appendChild(valText);
    }

    const label = svgEl('text', {
      x: (x + barW / 2).toFixed(1),
      y: height - 8,
      'text-anchor': 'middle',
      class: 'axis-label',
    });
    label.textContent = item.label;

    bar.addEventListener('pointerenter', (event) => {
      tooltip.show(event, `${item.label} (${item.month})`, [`${count} contributions`]);
    });
    bar.addEventListener('pointermove', (event) => tooltip.move(event));
    bar.addEventListener('pointerleave', () => tooltip.hide());

    svg.append(bar, label);
  });

  container.appendChild(svg);
}

function renderActivityStats(container, analytics) {
  if (!container) return;
  container.replaceChildren();

  const weeks = analytics?.calendar_weeks || [];
  const allDays = [];
  for (const week of weeks) {
    for (const entry of week) {
      if (entry.length >= 2 && entry[0]) {
        allDays.push([String(entry[0]), Number(entry[1] || 0)]);
      }
    }
  }
  allDays.sort((a, b) => a[0].localeCompare(b[0]));

  let bestStreak = 0;
  let currentStreak = 0;
  for (const [, count] of allDays) {
    if (count > 0) {
      currentStreak += 1;
      if (currentStreak > bestStreak) bestStreak = currentStreak;
    } else {
      currentStreak = 0;
    }
  }

  const summary = analytics?.summary || {};
  const total = Number(summary.contributions_12m ?? 0);
  const activeDays = Number(summary.active_days_12m ?? 0);
  const avgActive = activeDays > 0 ? (total / activeDays).toFixed(1) : '0.0';

  const months = analytics?.monthly_contributions || [];
  let topMonth = null;
  for (const m of months) {
    if (!topMonth || Number(m.count || 0) > Number(topMonth.count || 0)) {
      topMonth = m;
    }
  }

  const items = [
    {
      label: 'Longest Streak',
      value: `${bestStreak} ${bestStreak === 1 ? 'day' : 'days'}`,
      sub: 'Consecutive active days',
    },
    {
      label: 'Avg / Active Day',
      value: avgActive,
      sub: `Across ${activeDays} active days`,
    },
    {
      label: 'Busiest Month',
      value: topMonth ? `${topMonth.label} · ${topMonth.count}` : '—',
      sub: 'Peak monthly output',
    },
  ];

  for (const item of items) {
    const tile = document.createElement('div');
    tile.className = 'activity-stat';

    const label = document.createElement('div');
    label.className = 'activity-stat-label';
    label.textContent = item.label;

    const value = document.createElement('div');
    value.className = 'activity-stat-value';
    value.textContent = item.value;

    const sub = document.createElement('div');
    sub.className = 'activity-stat-sub';
    sub.textContent = item.sub;

    tile.append(label, value, sub);
    container.appendChild(tile);
  }
}

function renderDomainLanguageMatrix(container, sites, tooltip, callbacks) {
  if (!container) return;
  container.replaceChildren();

  const catCounts = new Map();
  const langCounts = new Map();

  const getSiteLangs = (site) =>
    (site.languages && site.languages.length
      ? site.languages
      : site.language
        ? [String(site.language).split('(')[0].trim()]
        : []
    ).filter((lang) => lang && lang !== 'Rich Text Format');

  for (const site of sites) {
    const colId = inferCollection(site);
    catCounts.set(colId, (catCounts.get(colId) || 0) + 1);
    for (const lang of getSiteLangs(site)) {
      langCounts.set(lang, (langCounts.get(lang) || 0) + 1);
    }
  }

  const categories = COLLECTIONS.filter((col) => (catCounts.get(col.id) || 0) > 0);
  const languages = Array.from(langCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([lang]) => lang);

  if (!categories.length || !languages.length) return;

  const cellBuckets = new Map();
  let maxCellCount = 1;

  for (const col of categories) {
    for (const lang of languages) {
      const matches = sites.filter(
        (site) => inferCollection(site) === col.id && getSiteLangs(site).includes(lang)
      );
      cellBuckets.set(`${col.id}::${lang}`, matches);
      if (matches.length > maxCellCount) maxCellCount = matches.length;
    }
  }

  const table = document.createElement('div');
  table.className = 'matrix-grid';
  table.style.gridTemplateColumns = `minmax(122px, auto) repeat(${languages.length}, minmax(0, 1fr))`;
  table.setAttribute('role', 'grid');
  table.setAttribute('aria-label', 'Category by Programming Language co-occurrence matrix');

  const corner = document.createElement('div');
  corner.className = 'matrix-corner';
  corner.textContent = 'Category \\ Lang';
  table.appendChild(corner);

  const colHeaders = new Map();
  for (const lang of languages) {
    const colHead = document.createElement('div');
    colHead.className = 'matrix-col-head';
    colHead.textContent = lang === 'JavaScript' ? 'JS' : lang === 'TypeScript' ? 'TS' : lang;
    colHead.title = lang;
    table.appendChild(colHead);
    colHeaders.set(lang, colHead);
  }

  for (const col of categories) {
    const rowHead = document.createElement('div');
    rowHead.className = 'matrix-row-head';
    rowHead.textContent = col.short;
    if (col.label !== col.short) {
      rowHead.title = col.label;
    }
    table.appendChild(rowHead);

    for (const lang of languages) {
      const matches = cellBuckets.get(`${col.id}::${lang}`) || [];
      const count = matches.length;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'matrix-cell';
      if (count === 0) {
        cell.classList.add('is-empty');
        cell.disabled = true;
        cell.setAttribute('aria-label', `${col.label} and ${lang}: 0 projects`);
      } else {
        const level = Math.max(1, Math.min(4, Math.ceil((count / maxCellCount) * 4)));
        cell.classList.add(`matrix-lvl-${level}`);
        cell.textContent = String(count);
        cell.setAttribute(
          'aria-label',
          `${col.label} and ${lang}: ${count} ${count === 1 ? 'project' : 'projects'}`
        );
        cell.addEventListener('click', () => {
          if (callbacks.onFilterCategoryLanguage) {
            callbacks.onFilterCategoryLanguage(col.id, lang);
          } else {
            callbacks.onFilterIntersection?.(col.id, lang);
          }
        });
      }

      const colHead = colHeaders.get(lang);
      cell.addEventListener('pointerenter', (event) => {
        rowHead.classList.add('is-highlighted');
        colHead?.classList.add('is-highlighted');
        const names = matches.map((s) => s.title || s.name).join(', ');
        tooltip.show(
          event,
          `${col.label} × ${lang}`,
          [
            `${count} ${count === 1 ? 'live site' : 'live sites'}`,
            names ? `${names}` : 'No projects at this intersection',
          ]
        );
      });
      cell.addEventListener('pointermove', (event) => tooltip.move(event));
      cell.addEventListener('pointerleave', () => {
        rowHead.classList.remove('is-highlighted');
        colHead?.classList.remove('is-highlighted');
        tooltip.hide();
      });

      table.appendChild(cell);
    }
  }

  container.appendChild(table);
}

function renderCodingRhythm(container, splitEl, metricGroup, analytics, tooltip) {
  if (!container) return;

  const weeks = analytics?.calendar_weeks || [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const fullNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const totals = [0, 0, 0, 0, 0, 0, 0];
  const activeDays = [0, 0, 0, 0, 0, 0, 0];

  for (const week of weeks) {
    for (const entry of week) {
      if (entry.length < 3) continue;
      const count = Number(entry[1] || 0);
      const wd = Number(entry[2] || 0);
      if (wd >= 0 && wd < 7) {
        totals[wd] += count;
        if (count > 0) activeDays[wd] += 1;
      }
    }
  }

  const rows = dayNames.map((short, idx) => {
    const total = totals[idx];
    const active = activeDays[idx];
    const avg = active > 0 ? total / active : 0;
    return {
      short,
      full: fullNames[idx],
      isWeekend: idx === 0 || idx === 6,
      total,
      active,
      avg,
    };
  });

  if (splitEl) {
    splitEl.replaceChildren();
    const weekendTotal = totals[0] + totals[6];
    const weekdayTotal = totals.slice(1, 6).reduce((acc, v) => acc + v, 0);
    const grandTotal = Math.max(1, weekdayTotal + weekendTotal);
    const weekdayPct = Math.round((weekdayTotal / grandTotal) * 100);
    const weekendPct = 100 - weekdayPct;

    const splitLabels = document.createElement('div');
    splitLabels.className = 'split-labels';
    const leftText = document.createElement('span');
    leftText.textContent = `Weekday: ${weekdayPct}% (${weekdayTotal})`;
    const rightText = document.createElement('span');
    rightText.textContent = `Weekend: ${weekendPct}% (${weekendTotal})`;
    splitLabels.append(leftText, rightText);

    const bar = document.createElement('div');
    bar.className = 'split-track';
    const weekdayBar = document.createElement('div');
    weekdayBar.className = 'split-weekday';
    weekdayBar.style.width = `${weekdayPct}%`;
    const weekendBar = document.createElement('div');
    weekendBar.className = 'split-weekend';
    weekendBar.style.width = `${weekendPct}%`;
    bar.append(weekdayBar, weekendBar);

    splitEl.append(splitLabels, bar);
  }

  let activeMetric = 'total';

  function draw() {
    container.replaceChildren();
    const values = rows.map((r) => (activeMetric === 'avg' ? r.avg : r.total));
    const maxVal = Math.max(1, ...values);
    const meanVal = values.reduce((a, b) => a + b, 0) / values.length;

    const width = 460;
    const height = 192;
    const padX = 20;
    const topY = 26;
    const baseY = 160;
    const plotH = baseY - topY;
    const slotW = (width - padX * 2) / 7;
    const barW = 34;

    const svg = svgEl('svg', {
      viewBox: `0 0 ${width} ${height}`,
      class: 'rhythm-svg',
      role: 'img',
      'aria-label': 'Day-of-week contribution rhythm bar chart',
    });

    svg.appendChild(
      svgEl('line', {
        x1: padX,
        y1: baseY,
        x2: width - padX,
        y2: baseY,
        class: 'chart-baseline',
      })
    );

    const meanY = baseY - (meanVal / maxVal) * plotH;
    svg.appendChild(
      svgEl('line', {
        x1: padX,
        y1: meanY.toFixed(1),
        x2: width - padX,
        y2: meanY.toFixed(1),
        class: 'mean-ref-line',
      })
    );

    const meanText = svgEl('text', {
      x: width - padX,
      y: (meanY - 5).toFixed(1),
      'text-anchor': 'end',
      class: 'mean-ref-label',
    });
    meanText.textContent =
      activeMetric === 'avg' ? `μ = ${meanVal.toFixed(1)}` : `μ = ${Math.round(meanVal)}`;
    svg.appendChild(meanText);

    rows.forEach((row, idx) => {
      const val = activeMetric === 'avg' ? row.avg : row.total;
      const barH = val > 0 ? Math.max(4, (val / maxVal) * plotH) : 2;
      const x = padX + idx * slotW + (slotW - barW) / 2;
      const y = baseY - barH;
      const isPeak = val === maxVal && val > 0;

      const bar = svgEl('rect', {
        x: x.toFixed(1),
        y: y.toFixed(1),
        width: barW,
        height: barH.toFixed(1),
        rx: 4,
        class: `rhythm-bar${isPeak ? ' is-peak' : ''}${row.isWeekend ? ' is-weekend' : ''}`,
      });

      const valLabel = svgEl('text', {
        x: (x + barW / 2).toFixed(1),
        y: (y - 6).toFixed(1),
        'text-anchor': 'middle',
        class: `monthly-val${isPeak ? ' is-peak' : ''}`,
      });
      valLabel.textContent = activeMetric === 'avg' ? val.toFixed(1) : String(val);

      const dayLabel = svgEl('text', {
        x: (x + barW / 2).toFixed(1),
        y: height - 10,
        'text-anchor': 'middle',
        class: 'axis-label',
      });
      dayLabel.textContent = row.short;

      bar.addEventListener('pointerenter', (event) => {
        tooltip.show(event, row.full, [
          `${row.total} total contributions across ${row.active} active days`,
          `Average on active ${row.short}s: ${row.avg.toFixed(1)}`,
        ]);
      });
      bar.addEventListener('pointermove', (event) => tooltip.move(event));
      bar.addEventListener('pointerleave', () => tooltip.hide());

      svg.append(bar, valLabel, dayLabel);
    });

    container.appendChild(svg);
  }

  if (metricGroup) {
    metricGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMetric = btn.dataset.metric || 'total';
        metricGroup.querySelectorAll('.seg-btn').forEach((b) => {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        draw();
      });
    });
  }

  draw();
}

function renderLanguageChart(container, noteEl, metricGroup, analytics, tooltip, callbacks) {
  if (!container) return;

  const languages = (analytics?.languages || []).slice(0, 8);
  const totalOwned = Number(analytics?.summary?.public_owned_repos || 1);
  let activeMetric = 'repos';

  if (noteEl && analytics?.hygiene_note) {
    noteEl.textContent = `Data hygiene: ${analytics.hygiene_note}`;
  }

  function draw() {
    container.replaceChildren();
    const sorted = [...languages].sort((a, b) =>
      activeMetric === 'bytes'
        ? b.bytes - a.bytes || b.repo_count - a.repo_count
        : b.repo_count - a.repo_count || b.bytes - a.bytes
    );

    const maxVal = Math.max(
      1,
      ...sorted.map((item) => (activeMetric === 'bytes' ? item.bytes : item.repo_count))
    );

    for (const lang of sorted) {
      const val = activeMetric === 'bytes' ? lang.bytes : lang.repo_count;
      const widthPct = Math.max(3, (val / maxVal) * 100);
      const valueLabel =
        activeMetric === 'bytes'
          ? `${formatBytes(lang.bytes)} · ${lang.share_pct}%`
          : `${lang.repo_count} ${lang.repo_count === 1 ? 'repo' : 'repos'} · ${Math.round((lang.repo_count / totalOwned) * 100)}%`;

      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'lang-row';
      row.title = `Filter Projects by ${lang.name}`;

      const topLine = document.createElement('div');
      topLine.className = 'lang-row-head';

      const nameWrap = document.createElement('span');
      nameWrap.className = 'lang-row-name';

      const dot = document.createElement('span');
      dot.className = 'lang-dot';
      dot.style.backgroundColor = lang.color || '#64748b';

      const nameText = document.createElement('span');
      nameText.textContent = lang.name;
      nameWrap.append(dot, nameText);

      const valSpan = document.createElement('span');
      valSpan.className = 'lang-row-val';
      valSpan.textContent = valueLabel;

      topLine.append(nameWrap, valSpan);

      const track = document.createElement('div');
      track.className = 'lang-track';
      const fill = document.createElement('div');
      fill.className = 'lang-fill';
      fill.style.width = `${widthPct.toFixed(1)}%`;
      fill.style.backgroundColor = lang.color || 'var(--accent)';
      track.appendChild(fill);

      row.append(topLine, track);

      row.addEventListener('pointerenter', (event) => {
        const repoList = (lang.repos || []).join(', ');
        tooltip.show(event, lang.name, [
          `${lang.repo_count} repositories · ${formatBytes(lang.bytes)} (${lang.share_pct}%)`,
          repoList ? `Top repos: ${repoList}` : '',
        ].filter(Boolean));
      });
      row.addEventListener('pointermove', (event) => tooltip.move(event));
      row.addEventListener('pointerleave', () => tooltip.hide());
      row.addEventListener('click', () => {
        if (callbacks.onFilterLanguage) {
          callbacks.onFilterLanguage(lang.name);
        } else {
          callbacks.onSearchText?.(lang.name);
        }
      });

      container.appendChild(row);
    }
  }

  if (metricGroup) {
    metricGroup.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMetric = btn.dataset.metric || 'repos';
        metricGroup.querySelectorAll('.seg-btn').forEach((b) => {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        draw();
      });
    });
  }

  draw();
}

export function initAnalytics(payload, callbacks = {}) {
  const analytics = payload?.analytics;
  const sites = Array.isArray(payload) ? payload : payload?.sites || [];
  if (!analytics) return;

  const tooltip = createTooltipController(document.getElementById('viz-tooltip'));

  renderKpis(
    document.getElementById('analytics-kpis'),
    analytics,
    sites.length
  );
  renderNetworkGraph(sites, analytics, tooltip, callbacks);
  renderHeatmap(
    document.getElementById('heatmap-wrap'),
    document.getElementById('heatmap-peak'),
    analytics,
    tooltip
  );
  renderMonthlyChart(
    document.getElementById('monthly-chart-wrap'),
    analytics,
    tooltip
  );
  renderActivityStats(
    document.getElementById('activity-stats'),
    analytics
  );
  renderLanguageChart(
    document.getElementById('language-chart-wrap'),
    document.getElementById('lang-hygiene-note'),
    document.getElementById('lang-metric-group'),
    analytics,
    tooltip,
    callbacks
  );
  renderDomainLanguageMatrix(
    document.getElementById('matrix-wrap'),
    sites,
    tooltip,
    callbacks
  );
  renderCodingRhythm(
    document.getElementById('rhythm-wrap'),
    document.getElementById('rhythm-split'),
    document.getElementById('rhythm-metric-group'),
    analytics,
    tooltip
  );
}
