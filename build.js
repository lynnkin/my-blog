const fs = require('fs');
const path = require('path');
const { marked } = require('marked');
const { parseFrontmatter } = require('./lib/frontmatter');
const { renderTemplate } = require('./lib/template');

const POSTS_DIR = path.join(__dirname, 'posts');
const TEMPLATES_DIR = path.join(__dirname, 'templates');
const STATIC_DIR = path.join(__dirname, 'static');
const APPS_DIR = path.join(__dirname, 'apps');
const OUTPUT_DIR = path.join(__dirname, 'dist');

function formatDate(dateStr) {
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(dateStr));
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadPosts() {
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md'));

  return files.map((file) => {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf-8');
    const { data, content } = parseFrontmatter(raw);

    if (!data.title || !data.date) {
      throw new Error(`"${file}" is missing required frontmatter (title, date).`);
    }

    return {
      slug: path.basename(file, '.md'),
      title: data.title,
      description: data.description || '',
      date: data.date,
      dateObj: new Date(data.date),
      displayDate: formatDate(data.date),
      html: marked.parse(content),
    };
  });
}

function renderHead(pageTitle, assetPrefix) {
  const template = fs.readFileSync(path.join(TEMPLATES_DIR, 'partials', 'head.html'), 'utf-8');
  return renderTemplate(template, { PAGE_TITLE: escapeHtml(pageTitle), ASSET_PREFIX: assetPrefix });
}

function renderHeader(assetPrefix) {
  const template = fs.readFileSync(path.join(TEMPLATES_DIR, 'partials', 'header.html'), 'utf-8');
  return renderTemplate(template, { ASSET_PREFIX: assetPrefix });
}

function buildPostPages(posts) {
  const template = fs.readFileSync(path.join(TEMPLATES_DIR, 'post.html'), 'utf-8');

  for (const post of posts) {
    const assetPrefix = '../';
    const page = renderTemplate(template, {
      HEAD: renderHead(post.title, assetPrefix),
      HEADER: renderHeader(assetPrefix),
      ASSET_PREFIX: assetPrefix,
      TITLE: escapeHtml(post.title),
      DATE: escapeHtml(post.displayDate),
      CONTENT: post.html,
    });
    fs.writeFileSync(path.join(OUTPUT_DIR, 'posts', `${post.slug}.html`), page, 'utf-8');
  }
}

function buildIndexPage(posts) {
  const template = fs.readFileSync(path.join(TEMPLATES_DIR, 'index.html'), 'utf-8');
  const assetPrefix = '';

  const postListHtml = posts
    .map(
      (post) => `      <li class="post-item">
        <a href="posts/${encodeURIComponent(post.slug)}.html">${escapeHtml(post.title)}</a>
        <time datetime="${escapeHtml(post.date)}">${escapeHtml(post.displayDate)}</time>
        <p>${escapeHtml(post.description)}</p>
      </li>`
    )
    .join('\n');

  const page = renderTemplate(template, {
    HEAD: renderHead('My Blog', assetPrefix),
    HEADER: renderHeader(assetPrefix),
    ASSET_PREFIX: assetPrefix,
    POST_LIST: postListHtml,
  });
  fs.writeFileSync(path.join(OUTPUT_DIR, 'index.html'), page, 'utf-8');
}

function build() {
  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUTPUT_DIR, 'posts'), { recursive: true });

  const posts = loadPosts().sort((a, b) => b.dateObj - a.dateObj);

  buildPostPages(posts);
  buildIndexPage(posts);
  fs.cpSync(STATIC_DIR, OUTPUT_DIR, { recursive: true });
  if (fs.existsSync(APPS_DIR)) {
    fs.cpSync(APPS_DIR, path.join(OUTPUT_DIR, 'apps'), {
      recursive: true,
      filter: (src) => !src.endsWith('.md'),
    });
  }

  console.log(`Built ${posts.length} posts -> dist/`);
}

build();
