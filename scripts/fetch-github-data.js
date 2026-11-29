// Pre-build script: fetch GitHub data and save as JSON for Jekyll
// Run: node scripts/fetch-github-data.js
// Called from CI before jekyll build

const GITHUB_API_BASE = 'https://api.github.com';
const USERNAME = 'oldzoomer-ru';
const OUTPUT_FILE = '_data/github.json';

const fs = require('node:fs');
const path = require('node:path');

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!response.ok) {
    throw new Error(`GitHub API error: HTTP ${response.status} for ${url}`);
  }
  return response.json();
}

function formatDate(isoDate) {
  if (!isoDate) return '';
  try {
    // Handle both full ISO strings and date-only strings
    const dateStr = isoDate.includes('T') ? isoDate : isoDate + 'T00:00:00Z';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  } catch {
    return isoDate;
  }
}

function starCount(count) {
  return count > 0 ? '\u2b50 ' + count : '';
}

async function fetchProfile() {
  return fetchJson(`${GITHUB_API_BASE}/users/${USERNAME}`);
}

async function fetchProfileReadme() {
  const response = await fetch(`${GITHUB_API_BASE}/repos/${USERNAME}/${USERNAME}/readme`, {
    headers: {
      'Accept': 'application/vnd.github.raw+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  });
  if (!response.ok) throw new Error(`Profile README not found: HTTP ${response.status}`);
  return response.text();
}

async function fetchAllRepos() {
  return fetchJson(`${GITHUB_API_BASE}/users/${USERNAME}/repos?per_page=100&type=owner&sort=updated`);
}

async function fetchGists() {
  return fetchJson(`${GITHUB_API_BASE}/users/${USERNAME}/gists?per_page=100`);
}

async function fetchActivity() {
  const events = await fetchJson(`${GITHUB_API_BASE}/users/${USERNAME}/events?per_page=100`);
  const commits = [];
  for (const event of events) {
    if (event.type !== 'PushEvent') continue;
    if (commits.length >= 10) break;
    const payload = event.payload;
    const commitIds = payload?.commit_ids;
    if (!commitIds || commitIds.length === 0) continue;
    const sha = commitIds[0];
    const repoName = event.repo.name;
    try {
      const commitData = await fetchJson(`${GITHUB_API_BASE}/repos/${repoName}/commits/${sha}`);
      const commitObj = commitData.commit;
      const author = commitData.author;
      commits.push({
        sha,
        message: commitObj?.message ?? '',
        html_url: commitData.html_url ?? '',
        authorLogin: author?.login ?? '',
        authorAvatarUrl: author?.avatar_url ?? '',
        committedDate: commitObj?.committed_date ?? '',
      });
    } catch { /* skip */ }
  }
  const recentRepos = [];
  for (const event of events) {
    if (event.type !== 'CreateEvent') continue;
    if (recentRepos.length >= 5) break;
    const repo = event.repo;
    if (!repo) continue;
    try {
      const repoData = await fetchJson(`${GITHUB_API_BASE}/repos/${repo.name}`);
      recentRepos.push(repoData);
    } catch { /* skip */ }
  }
  return { recentCommits: commits, recentRepos };
}

function buildContactInfo(profile) {
  const parts = [];
  if (profile.location) parts.push(profile.location);
  if (profile.email) parts.push(profile.email);
  if (profile.blog) {
    const blog = profile.blog.startsWith('http') ? profile.blog : `https://${profile.blog}`;
    parts.push(blog);
  }
  return parts.join(' \u00b7 ');
}

function extractFirstHeading(readme) {
  const match = readme.match(/^#{1,6}\s+(.+)$/m);
  return match ? match[1].trim() : 'README';
}

function formatProfileReadme(readme) {
  if (!readme?.trim()) return [];
  const title = extractFirstHeading(readme);
  return [{ title, subtitle: '', description: readme, highlights: [], url: null, isHtml: false }];
}

function formatAllRepos(repos) {
  if (!repos?.length) return [];
  return repos
    .filter(r => !r.fork)
    .sort((a, b) => b.stargazers_count - a.stargazers_count || b.updated_at.localeCompare(a.updated_at))
    .slice(0, 20)
    .map(r => {
      const highlights = [starCount(r.stargazers_count), r.language || ''].filter(Boolean).join(' ');
      return {
        title: r.name,
        subtitle: `Updated ${formatDate(r.updated_at)}`,
        description: r.description || '',
        highlights: highlights ? [highlights] : [],
        url: r.html_url,
        isHtml: false,
      };
    });
}

function formatGists(gists) {
  if (!gists?.length) return [];
  return gists.slice(0, 10).map(g => {
    const fileNames = Object.keys(g.files || {});
    const subtitle = g.description?.trim() || (fileNames.length ? fileNames.join(', ') : '');
    const desc = `Updated ${formatDate(g.updated_at)}`;
    const highlights = [
      `Files: ${g.files ? Object.keys(g.files).length : 0}`,
      `Comments: ${g.comments}`,
    ];
    return {
      title: g.id,
      subtitle,
      description: desc,
      highlights,
      url: g.html_url,
      isHtml: false,
    };
  });
}

function formatActivity(activity) {
  if (!activity) return [];
  const items = [];
  (activity.recentCommits || []).slice(0, 5).forEach(c => {
    const message = c.message?.split('\n')[0] || '';
    const truncated = message.length > 100 ? message.substring(0, 100) + '\u2026' : message;
    items.push({
      title: truncated,
      subtitle: c.authorLogin || '',
      description: formatDate(c.committedDate),
      highlights: [],
      url: c.html_url,
      isHtml: false,
    });
  });
  (activity.recentRepos || []).forEach(r => {
    items.push({
      title: r.name,
      subtitle: r.language || '',
      description: `Created: ${formatDate(r.updated_at)}`,
      highlights: [],
      url: r.html_url,
      isHtml: false,
    });
  });
  return items;
}

function formatStats(profile) {
  if (!profile) return [];
  const highlights = [
    `Repos: ${profile.public_repos}`,
    `Stars: ${profile.public_repos}`,
    `Followers: ${profile.followers}`,
    `Gists: ${profile.public_gists}`,
  ];
  return [{
    title: 'Statistics',
    subtitle: `@${profile.login}`,
    description: `On GitHub since ${formatDate(profile.created_at)}`,
    highlights,
    url: null,
    isHtml: false,
  }];
}

async function main() {
  console.log('Fetching GitHub data...');

  const [profile, profileReadme, allRepos, gists, activity] = await Promise.all([
    fetchProfile(),
    fetchProfileReadme(),
    fetchAllRepos(),
    fetchGists(),
    fetchActivity(),
  ]);

  const fullName = profile.name?.trim() || profile.login || 'GitHub user';
  const bio = profile.bio || '';
  const contactInfo = buildContactInfo(profile);

  const data = {
    fullName,
    bio,
    contactInfo,
    profileReadme: formatProfileReadme(profileReadme),
    allRepos: formatAllRepos(allRepos),
    gists: formatGists(gists),
    activity: formatActivity(activity),
    stats: formatStats(profile),
    profile: {
      login: profile.login,
      name: profile.name,
      bio: profile.bio,
      avatar_url: profile.avatar_url,
      html_url: profile.html_url,
      location: profile.location,
      email: profile.email,
      blog: profile.blog,
      followers: profile.followers,
      following: profile.following,
      public_repos: profile.public_repos,
      public_gists: profile.public_gists,
      created_at: profile.created_at,
      links: profile.links || [],
    },
    allReposRaw: allRepos.filter(r => !r.fork)
      .sort((a, b) => b.stargazers_count - a.stargazers_count || b.updated_at.localeCompare(a.updated_at)),
    gistsRaw: gists,
    activity: {
      recentCommits: activity.recentCommits || [],
      recentRepos: activity.recentRepos || [],
    },
    profileReadmeRaw: profileReadme,
  };

  const output = path.join(__dirname, '..', OUTPUT_FILE);
  fs.writeFileSync(output, JSON.stringify(data, null, 2));
  console.log(`GitHub data saved to ${OUTPUT_FILE}`);
  console.log(`  Profile: ${fullName} (@${profile.login})`);
  console.log(`  Repos: ${allRepos.filter(r => !r.fork).length}`);
  console.log(`  Gists: ${gists.length}`);
  console.log(`  Commits: ${activity.recentCommits?.length || 0}`);
}

main().catch(err => {
  console.error('Failed to fetch GitHub data:', err.message);
  process.exit(1);
});

