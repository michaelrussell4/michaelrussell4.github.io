import { initAnalytics } from './analytics.js';
import {
  buildProjectCard,
  formatDate,
  getFeaturedSites,
  initThemeToggle,
  loadCatalogData,
} from './catalog.js';

const state = {
  sites: [],
  generatedAt: null,
  dualPreviews: new Set(),
};

const elements = {
  themeToggle: document.getElementById('theme-toggle'),
  heroSiteCount: document.getElementById('hero-site-count'),
  syncMeta: document.getElementById('sync-meta'),
  projectsGrid: document.getElementById('projects-grid'),
  remainingCount: document.getElementById('remaining-count'),
  browseAllBtn: document.getElementById('browse-all-btn'),
  directoryCta: document.getElementById('directory-cta'),
  errorState: document.getElementById('error-state'),
};

function navigateToDirectory(params = {}) {
  const query = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    const clean = String(val || '').trim();
    if (clean) query.set(key, clean);
  }
  const qs = query.toString();
  window.location.href = qs ? `projects.html?${qs}` : 'projects.html';
}

function renderFeatured() {
  const grid = elements.projectsGrid;
  if (!grid) return;
  grid.replaceChildren();

  const featured = getFeaturedSites(state.sites);
  const fragment = document.createDocumentFragment();
  for (const site of featured) {
    fragment.appendChild(
      buildProjectCard(site, {
        dualPreviews: state.dualPreviews,
        showFeaturedBadge: true,
        onCollectionClick: (collectionId) => navigateToDirectory({ collection: collectionId }),
      })
    );
  }
  grid.appendChild(fragment);

  const remaining = Math.max(0, state.sites.length - featured.length);
  if (elements.remainingCount) {
    elements.remainingCount.textContent = remaining > 0 ? `${remaining} more` : 'Explore all';
  }
  if (elements.browseAllBtn) {
    elements.browseAllBtn.textContent = `Browse All ${state.sites.length} Projects →`;
  }
  if (elements.directoryCta) {
    elements.directoryCta.hidden = state.sites.length === 0;
  }
}

async function init() {
  try {
    const { payload, sites, dualPreviews } = await loadCatalogData();
    state.sites = sites;
    state.dualPreviews = dualPreviews;
    state.generatedAt = Array.isArray(payload) ? null : payload.generated_at;

    if (elements.heroSiteCount) {
      elements.heroSiteCount.textContent = String(sites.length);
    }
    if (elements.syncMeta) {
      const dateStr = formatDate(state.generatedAt);
      elements.syncMeta.textContent = dateStr
        ? `${sites.length} sites · Synced ${dateStr}`
        : `${sites.length} live sites`;
    }

    renderFeatured();
    initAnalytics(payload, {
      onFilterCollection: (collection) => navigateToDirectory({ collection }),
      onFilterLanguage: (lang) => navigateToDirectory({ lang }),
      onFilterCategoryLanguage: (collection, lang) => navigateToDirectory({ collection, lang }),
      onFilterTopic: (topic) => navigateToDirectory({ topic }),
      onSearchText: (query) => navigateToDirectory({ q: query }),
      onFilterIntersection: (topic, lang) => navigateToDirectory({ topic, q: lang }),
    });
  } catch (error) {
    console.error('Failed to load sites.json:', error);
    if (elements.syncMeta) {
      elements.syncMeta.textContent = 'Sync unavailable';
    }
    if (elements.directoryCta) {
      elements.directoryCta.hidden = true;
    }
    if (elements.errorState) {
      elements.errorState.hidden = false;
    }
  }
}

initThemeToggle(elements.themeToggle, () => state.dualPreviews);
init();
