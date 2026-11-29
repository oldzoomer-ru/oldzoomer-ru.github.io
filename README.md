# oldzoomer.ru — Jekyll Static Portfolio

Static portfolio website for Egor Gavrilov (Java Developer), rebuilt from React to Jekyll for pure static generation on CI/CD.

## Features

- **Static site generation** — all data fetched at build time via a Node.js pre-build script
- **GitHub Pages deployment** — uses `jekyll-build-pages` action for fast, reliable builds
- **GNOME Adwaita theme** — Libadwaita-inspired design with dark mode support
- **Responsive** — works on mobile and desktop
- **Cantarell font** — matching the original Vaadin version
- **SEO-optimized** — full meta tags, structured data (JSON-LD), sitemap

## Tech Stack

- **Jekyll** — static site generator
- **kramdown** — Markdown parser (GitHub Flavored Markdown)
- **Node.js** — pre-build script to fetch GitHub API data
- **GitHub Pages** — hosting and CI/CD
- **Adwaita CSS** — GNOME-style theming

## Build Process

```text
CI Trigger → fetch-github-data.js → Jekyll Build → GitHub Pages Deploy
```

1. `scripts/fetch-github-data.js` fetches profile, repos, gists, activity, and README from GitHub API
2. Data is saved to `_data/github.json`
3. Jekyll builds static HTML from `_layouts/` and `index.html` using Liquid templates
4. Output goes to `_site/` and is deployed to GitHub Pages

## Local Testing

```bash
# Install Jekyll (requires Ruby 3.0+)
gem install jekyll bundler

# Build
bundle exec jekyll build --source . --destination _site --config _config.yml

# Preview locally
bundle exec jekyll serve --source . --destination _site --livereload --config _config.yml
```

Or run the data fetcher manually:

```bash
node scripts/fetch-github-data.js
bundle exec jekyll build
```

## Structure

```text
├── _config.yml          # Jekyll configuration
├── _layouts/            # HTML templates
│   ├── default.html     # Home page layout
│   └── repos.html       # Repos page layout
├── _includes/           # Reusable partials
│   ├── header.html
│   └── navigation.html
├── _data/               # Pre-fetched GitHub data (generated)
│   └── github.json
├── assets/
│   └── css/
│       └── style.css    # Combined Adwaita theme CSS
├── fonts/               # Cantarell font
│   └── Cantarell-VF.otf
├── scripts/
│   └── fetch-github-data.js  # GitHub API data fetcher
├── repos/
│   └── index.html       # Repositories & Gists page
├── index.html           # Home page
├── robots.txt
├── sitemap.xml
└── README.md
```

## CI/CD

- **CI** — validates build on push/PR
- **PR Check** — validates build on pull requests
- **Deploy** — builds and deploys to GitHub Pages on push to master/main

## GitHub API Rate Limits

Public GitHub API allows 60 requests/hour without authentication.
The pre-build script runs in CI where this is sufficient (one build = one set of requests).
For higher limits, add a personal access token via CI secrets.
