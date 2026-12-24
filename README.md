# michaelrussell4.github.io

Personal engineering portfolio and auto-updating GitHub Pages project hub for **Mike Russell** ([michaelrussell4.github.io](https://michaelrussell4.github.io/)).

Built with zero trackers, zero ads, and zero external runtime frameworks: semantic HTML, custom CSS properties, vanilla ES module JavaScript, and a stdlib-only Python sync script deployed via GitHub Actions.

## How the Auto-Updating Hub Works

1. **`scripts/fetch_sites.py`** queries `https://api.github.com/users/michaelrussell4/repos?per_page=100&type=owner` (authenticated via `GITHUB_TOKEN` in GitHub Actions to avoid rate limits).
2. It keeps public, non-archived repositories where `has_pages == true`, excluding `michaelrussell4.github.io` and any repository tagged with the GitHub topic `hide-from-hub`.
3. For each repository, it extracts the display title, live GitHub Pages URL (or custom domain via `homepage` / `CNAME`), description (falling back to the first non-heading paragraph of `README.md` if blank), GitHub topics, primary language, `pushed_at`, and `html_url`, then writes `data/sites.json` sorted by `pushed_at` descending.
4. **`data/overrides.json`** provides optional clean display titles, collection assignments, and fallback topics used only when a repository has no GitHub topics assigned yet. Assigning topics directly on GitHub always takes precedence.
5. **`data/featured.json`** controls which projects appear in the homepage Featured section and their exact display order—edit the JSON array directly on GitHub or locally and push to update.
6. **`.github/workflows/deploy.yml`** runs daily at `07:00 UTC`, on `workflow_dispatch`, and on push to `main` or `master`, refreshing `data/sites.json` and deploying `_site/` to GitHub Pages.

## Local Preview

```powershell
# Refresh data/sites.json using your local GitHub CLI token (optional for rate limits)
$env:GITHUB_TOKEN = (gh auth token)
uv run python scripts/fetch_sites.py

# Serve locally
uv run python -m http.server 8000
```

## GitHub Pages Setup

In the repository's GitHub settings, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** so `.github/workflows/deploy.yml` builds and publishes the refreshed hub automatically.
