/*
 * 대한세라믹스 홈페이지 '소식' 만들기 (build_site.js)
 * ------------------------------------------------------------------
 * 하는 일
 *  1. content/posts 폴더의 마크다운(.md) 글을 모두 읽습니다.
 *     (draft: true 인 글은 홈페이지에 넣지 않습니다)
 *  2. 지금 홈페이지와 같은 메뉴·푸터·디자인으로
 *     - 소식 목록 페이지(news.html)
 *     - 글마다 상세 페이지(news-글이름.html)
 *     를 만듭니다.
 *  3. 지금 있는 페이지·이미지·관리자 화면(admin)을 dist 폴더에 그대로 복사하고,
 *     복사본에만 '소식' 메뉴와 홈 화면 '최신 소식' 칸을 넣습니다. (원본 파일은 바꾸지 않습니다)
 *  4. dist 안에 sitemap.xml(소식 페이지 포함)과 robots.txt를 만듭니다.
 *
 * 실행: 이 폴더에서  node build_site.js   (설치할 프로그램 없음, Node.js만 있으면 됩니다)
 * 결과: dist 폴더 → dist/news.html 을 열면 소식 목록이 보입니다.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

/* ================================================================
 * ▼ 홈페이지 공개 주소: 여기 한 곳만 바꾸면 됩니다. (끝에 / 없이)
 *   Netlify에서 환경변수 SITE_URL 을 넣으면 그 값이 먼저 쓰입니다.
 *   이 주소로 dist 안 모든 페이지의 대표 주소(canonical)·공유 태그·
 *   sitemap.xml·robots.txt 주소가 함께 바뀝니다.
 * ================================================================ */
const SITE_URL_DEFAULT = 'https://www.dh-c.co.kr';
const SITE_URL = String(process.env.SITE_URL || SITE_URL_DEFAULT).trim().replace(/\/+$/, '');
const ORIGINAL_URL = 'https://www.dh-c.co.kr'; // 지금 페이지들에 적혀 있는 주소 (바꾸지 마세요)

const ROOT = __dirname;
const POSTS_DIR = path.join(ROOT, 'content', 'posts');
const DIST = path.join(ROOT, 'dist');
const TEMPLATE_PAGE = 'faq.html'; // 메뉴·푸터·글꼴을 가져올 기준 페이지
const PUBLISHER = '㈜대한세라믹스';
const BRAND = '대한세라믹스';

/* dist로 복사하지 않을 것 */
const SKIP_COPY = new Set(['dist', 'content', 'node_modules', 'build_site.js', 'netlify.toml', 'sitemap.xml', 'robots.txt', '.git', '.github', '새 폴더']);

/* 관련 서비스 페이지 연결: 글 제목·요약·본문에 아래 낱말이 나오면 그 페이지를 추천합니다 */
const RELATED = [
  { href: 'thermal-filler.html', label: '방열 필러용 구형 알루미나', words: ['방열', '필러', '구형', '구상', 'SRA', 'TIM', '갭필러', '열전도'] },
  { href: 'battery-separator.html', label: '배터리 분리막용 알루미나', words: ['분리막', '배터리', '2차전지', '이차전지', 'ALK', '보에마이트'] },
  { href: 'electronic-materials.html', label: '반도체·전자재료용 알루미나', words: ['반도체', 'EMC', 'LMC', '전자재료', 'ALPHERIX', 'JKR', '저알파선', '이소결', 'ALG', '고순도', 'HPA'] },
  { href: 'refractory.html', label: '내화원료', words: ['내화', '제철', '캐스터블'] },
  { href: 'abrasive.html', label: '연마재', words: ['연마'] },
  { href: 'technology.html', label: '기술·품질', words: ['품질', 'ISO', '분석', '시험성적', '검사'] }
];
const RELATED_DEFAULT = { href: 'products.html', label: '제품 전체 보기' };

const warnings = [];
const warn = (m) => { warnings.push(m); };

/* ---------------- 작은 도구들 ---------------- */
const read = (p) => fs.readFileSync(p, 'utf8');
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s, 'utf8'); };
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ARROW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, ent.name), d = path.join(dst, ent.name);
    if (ent.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

function fmtDate(iso) { // 2026-12-20 → 2026.12.20
  return iso.replace(/-/g, '.');
}

/* ---------------- 글 읽기 (front matter) ---------------- */
function parseFrontMatter(text) {
  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return null;
  const data = {};
  const lines = m[1].split('\n');
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (!kv) continue;
    let key = kv[1], val = kv[2].trim();
    if (val === '>' || val === '|' || val === '>-' || val === '|-') { // 여러 줄 값
      const buf = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) buf.push(lines[++i].trim());
      val = buf.join(val.startsWith('>') ? ' ' : '\n');
    } else if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
      if (kv[2].trim().startsWith('"')) val = val.replace(/\\"/g, '"').replace(/\\\\/g, '\\');
      else val = val.replace(/''/g, "'");
    }
    data[key] = val;
  }
  return { data, body: m[2] };
}

function toBool(v) { return /^(true|yes|on|1)$/i.test(String(v || '').trim()); }

function normDate(v) {
  const m = String(v || '').match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return '';
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}

function slugFor(file) {
  const base = path.basename(file, path.extname(file));
  let s = base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const letters = s.replace(/[\d-]/g, '');
  if (letters.length < 3 || s !== base.toLowerCase()) { // 한글 등 영문이 아닌 이름 → 짧은 고유 번호를 붙임
    const h = crypto.createHash('sha1').update(base).digest('hex').slice(0, 6);
    s = (s ? s + '-' : '') + h;
  }
  return s;
}

/* 대표이미지 경로 정리: 실제 파일이 있을 때만 사용 */
function resolveImage(v, file) {
  let p = String(v || '').trim();
  if (!p) return '';
  if (/^https?:\/\//i.test(p)) return p;
  p = p.replace(/^\.?\/+/, '');
  const candidates = p.includes('/') ? [p] : ['images/uploads/' + p, 'images/' + p];
  for (const c of candidates) if (fs.existsSync(path.join(ROOT, c))) return c;
  warn(`${file}: 대표이미지 "${v}" 파일을 찾지 못해 빈 자리 틀로 표시했습니다.`);
  return '';
}

function absUrl(p) { return /^https?:\/\//i.test(p) ? p : SITE_URL + '/' + p.replace(/^\/+/, ''); }

/* ---------------- 마크다운 → HTML (따로 설치할 것 없이) ---------------- */
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_, alt, src) => {
    const u = /^https?:/i.test(src) ? src : src.replace(/^\.?\/+/, '');
    return `<img src="${u}" alt="${alt}" loading="lazy">`;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, txt, href) => {
    const ext = /^https?:/i.test(href);
    const h = ext || /^(mailto:|tel:|#)/i.test(href) ? href : href.replace(/^\.?\/+/, '');
    return `<a href="${h}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${txt}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[+i])}</code>`);
  return s;
}

function markdown(md, title, file) {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0, firstHeading = true;
  const isBlank = (l) => !l.trim();
  const blockStart = (l) => /^(#{1,6}\s|>\s?|```|\s*([-*+]|\d+[.)])\s+|\|.*\||(-{3,}|\*{3,}|_{3,})\s*$)/.test(l);

  while (i < lines.length) {
    let line = lines[i];
    if (isBlank(line)) { i++; continue; }

    // 블로그 규칙의 입력칸·이미지 칸·글자 수 줄은 화면에 보이지 않게 숨김
    if (/^\s*\[(여기에 입력|이미지\s*\d*)\s*:/.test(line) || /^\s*본문 글자 수\s*:/.test(line)) {
      warn(`${file}: "${line.trim().slice(0, 40)}…" 줄은 글쓰기용 안내 줄이라 화면에 보이지 않게 숨겼습니다. 필요한 내용이면 채워 넣어 주세요.`);
      out.push(`<!-- ${line.trim().replace(/--/g, '—')} -->`); i++; continue;
    }

    if (/^```/.test(line)) {
      const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue;
    }

    let h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      const text = h[2];
      if (firstHeading && h[1].length === 1 && text.replace(/\s/g, '') === String(title).replace(/\s/g, '')) { firstHeading = false; i++; continue; }
      firstHeading = false;
      const lvl = Math.min(Math.max(h[1].length, 2), 4); // 본문 제목은 h2부터 (페이지 큰 제목 h1은 하나만)
      out.push(`<h${lvl}>${inline(text)}</h${lvl}>`); i++; continue;
    }
    firstHeading = false;

    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      out.push(`<blockquote>${markdown(buf.join('\n'), '', file)}</blockquote>`); continue;
    }

    if (/^\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(line); i += 2;
      const rows = [];
      while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push('<div class="table-wrap"><table><thead><tr>' + head.map((c) => `<th scope="col">${inline(c)}</th>`).join('') +
        '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>');
      continue;
    }

    const li = line.match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
    if (li) {
      const ordered = /\d/.test(li[1]);
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^\s*([-*+]|\d+[.)])\s+(.*)$/);
        if (m && /\d/.test(m[1]) === ordered) { items.push(m[2]); i++; }
        else if (!isBlank(lines[i]) && /^\s{2,}\S/.test(lines[i]) && items.length) { items[items.length - 1] += ' ' + lines[i].trim(); i++; }
        else break;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(`<${tag}>` + items.map((t) => `<li>${inline(t)}</li>`).join('') + `</${tag}>`); continue;
    }

    const buf = [];
    while (i < lines.length && !isBlank(lines[i]) && !blockStart(lines[i]) && !/^\s*\[(여기에 입력|이미지\s*\d*)\s*:/.test(lines[i])) buf.push(lines[i++].trim());
    if (!buf.length) { buf.push(lines[i++].trim()); }
    out.push(`<p>${buf.map(inline).join('<br>')}</p>`);
  }
  return out.join('\n');
}

function plainText(md) {
  return md.replace(/```[\s\S]*?```/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[#>*_`|-]/g, ' ');
}

/* ---------------- 기준 페이지에서 메뉴·푸터 가져오기 ---------------- */
const tpl = read(path.join(ROOT, TEMPLATE_PAGE));
function cut(src, startRe, endStr) {
  const s = src.search(startRe);
  if (s < 0) throw new Error(`기준 페이지(${TEMPLATE_PAGE})에서 필요한 부분을 찾지 못했습니다: ${startRe}`);
  const e = src.indexOf(endStr, s);
  if (e < 0) throw new Error(`기준 페이지(${TEMPLATE_PAGE})에서 끝 부분을 찾지 못했습니다: ${endStr}`);
  return src.slice(s, e + endStr.length);
}
const HEAD_ASSETS = [
  /<meta name="theme-color"[^>]*>/, /<link rel="icon"[^>]*>/, /<link rel="preconnect"[^>]*>/,
  /<link rel="stylesheet" href="https:\/\/cdn\.jsdelivr\.net[^>]*>/, /<link rel="stylesheet" href="style\.css[^"]*">/
].map((re) => (tpl.match(re) || [''])[0]).filter(Boolean).join('\n');
const STYLE_VER = (tpl.match(/style\.css\?v=([\w.-]+)/) || [, ''])[1];
const HEADER = cut(tpl, /<a class="skip"/, '</header>').replace(/\s+aria-current="page"/g, '');
const FOOTER = cut(tpl, /<footer class="site-footer/, '</nav>', ) /* 푸터 + 고정 문의 버튼 + 휴대폰 아래 줄 */;
const SCRIPT = (tpl.match(/<script src="script\.js[^"]*"[^>]*><\/script>/) || ['<script src="script.js" defer></script>'])[0];
const NEWS_CSS = `<link rel="stylesheet" href="news.css${STYLE_VER ? '?v=' + STYLE_VER : ''}">`;

/* 메뉴·푸터에 '소식' 넣기 (dist 복사본에만) */
function addNewsNav(html, current) {
  html = html.replace(/<nav class="nav" aria-label="주요 메뉴">([\s\S]*?)<\/nav>/, (all, inner) => {
    if (/href="news\.html"/.test(inner)) return all;
    const link = `<a href="news.html"${current ? ' aria-current="page"' : ''}>소식</a>`;
    const at = inner.search(/\s*<a href="contact\.html"/);
    const next = at >= 0 ? inner.slice(0, at) + '\n      ' + link + inner.slice(at) : inner.replace(/\s*$/, '\n      ' + link + '\n    ');
    return `<nav class="nav" aria-label="주요 메뉴">${next}</nav>`;
  });
  html = html.replace(/(<ul class="ft-2col">)([\s\S]*?)(\n\s*<\/ul>)/, (all, a, inner, b) =>
    /href="news\.html"/.test(inner) ? all : a + inner + '\n        <li><a href="news.html">소식</a></li>' + b);
  return html;
}

function pageShell({ title, description, canonical, ogType, ogImage, jsonld, body, current }) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="대한세라믹스 DAEHAN CERAMICS">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:locale" content="ko_KR">
${HEAD_ASSETS}
${NEWS_CSS}
${jsonld ? `<script type="application/ld+json">\n${JSON.stringify(jsonld, null, 2).replace(/</g, '\\u003c')}\n</script>` : ''}
</head>
<body>
${addNewsNav(HEADER, current)}

<main id="main">
${body}
</main>

${addNewsNav(FOOTER)}

${SCRIPT}
</body>
</html>
`;
}

function thumb(post, cls) {
  if (post.image) {
    return `<div class="${cls}"><img src="${esc(post.image)}" alt="${esc(post.title)} 대표 이미지" loading="lazy"></div>`;
  }
  return `<div class="${cls} news-ph" aria-hidden="true"><img src="images/logo.svg" alt="" width="46" height="28"><span>DAEHAN CERAMICS</span></div>`;
}

function card(post) {
  return `<article class="news-card">
          <a class="news-card-link" href="${post.url}">
            ${thumb(post, 'news-thumb')}
            <div class="news-card-body">
              <p class="news-meta">${post.category ? `<span class="news-cat">${esc(post.category)}</span>` : ''}<time datetime="${post.date}">${fmtDate(post.date)}</time></p>
              <h3 class="news-title">${esc(post.title)}</h3>
              ${post.summary ? `<p class="news-sum">${esc(post.summary)}</p>` : ''}
              <span class="text-link">글 읽기 ${ARROW}</span>
            </div>
          </a>
        </article>`;
}

/* ================================================================
 * 1. 글 모으기
 * ================================================================ */
fs.mkdirSync(POSTS_DIR, { recursive: true });
const posts = [];
let draftCount = 0;
for (const name of fs.readdirSync(POSTS_DIR).filter((f) => /\.md$/i.test(f)).sort()) {
  const file = 'content/posts/' + name;
  const parsed = parseFrontMatter(read(path.join(POSTS_DIR, name)));
  if (!parsed) { warn(`${file}: 맨 위 --- 정보(front matter)가 없어 건너뛰었습니다.`); continue; }
  const d = parsed.data;
  if (toBool(d.draft)) { draftCount++; continue; }
  const title = String(d.title || '').trim();
  const date = normDate(d.date);
  if (!title) { warn(`${file}: 제목(title)이 없어 건너뛰었습니다.`); continue; }
  if (!date) { warn(`${file}: 작성일(date)이 없거나 형식이 달라(예: 2026-12-20) 건너뛰었습니다.`); continue; }
  const slug = slugFor(name);
  const text = `${title} ${d.summary || ''} ${plainText(parsed.body)}`;
  const scored = RELATED.map((r) => ({ r, n: r.words.reduce((a, w) => a + (text.split(w).length - 1), 0) }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 2).map((x) => x.r);
  posts.push({
    file, slug, title, date,
    category: String(d.category || '').trim(),
    summary: String(d.summary || '').trim(),
    image: resolveImage(d.image, file),
    body: parsed.body,
    url: `news-${slug}.html`,
    related: scored.length ? scored : [RELATED_DEFAULT]
  });
}
posts.sort((a, b) => (a.date === b.date ? a.title.localeCompare(b.title, 'ko') : a.date < b.date ? 1 : -1));

/* ================================================================
 * 2. dist 새로 만들기 + 기존 파일 복사
 * ================================================================ */
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
for (const ent of fs.readdirSync(ROOT, { withFileTypes: true })) {
  if (SKIP_COPY.has(ent.name) || ent.name.startsWith('.')) continue;
  const s = path.join(ROOT, ent.name), d = path.join(DIST, ent.name);
  if (ent.isDirectory()) { if (ent.name === 'images' || ent.name === 'admin') copyDir(s, d); continue; }
  if (/\.(html|css|js|svg|ico|png|jpg|jpeg|webp|txt|webmanifest)$/i.test(ent.name)) fs.copyFileSync(s, d);
}

/* 복사한 한국어 페이지에 '소식' 메뉴 넣기, 공개 주소 맞추기, 홈에 최신 소식 넣기 */
const latest = posts.slice(0, 3);
const homeNews = latest.length ? `<section class="section section--soft news-home" aria-labelledby="news-home-title">
    <div class="container">
      <div class="section-head section-head--split reveal">
        <div>
          <p class="overline">News</p>
          <h2 id="news-home-title" class="h-section">대한세라믹스 소식</h2>
        </div>
        <div>
          <p class="lead">새로 올라온 글을 확인해 보세요.</p>
          <div class="btn-row" style="margin-top:24px"><a class="btn btn-ghost" href="news.html">소식 전체 보기 ${ARROW}</a></div>
        </div>
      </div>
      <div class="news-grid">
        ${latest.map(card).join('\n        ')}
      </div>
    </div>
  </section>

  ` : '';
for (const name of fs.readdirSync(DIST).filter((f) => /\.html$/i.test(f))) {
  const p = path.join(DIST, name);
  let html = read(p);
  if (SITE_URL !== ORIGINAL_URL) html = html.split(ORIGINAL_URL).join(SITE_URL);
  if (/<html lang="ko"/.test(html)) {
    html = addNewsNav(html, false);
    if (!/news\.css/.test(html)) html = html.replace(/(<link rel="stylesheet" href="style\.css[^"]*">)/, `$1\n${NEWS_CSS}`);
  }
  if (name === 'index.html' && homeNews) {
    const at = html.indexOf('<section class="section" aria-labelledby="faq-title">');
    const at2 = at >= 0 ? at : html.indexOf('<section class="cta-band"');
    if (at2 >= 0) html = html.slice(0, at2) + homeNews + html.slice(at2);
    else warn('index.html에서 최신 소식을 넣을 자리를 찾지 못했습니다.');
  }
  write(p, html);
}

/* ================================================================
 * 3. 소식 목록 페이지 news.html
 * ================================================================ */
const listBody = `  <section class="page-hero news-hero">
    <div class="container">
      <div class="reveal">
        <nav class="breadcrumb" aria-label="현재 위치"><a href="index.html">홈</a><span aria-hidden="true">›</span><span>소식</span></nav>
        <p class="overline">News</p>
        <h1>대한세라믹스 소식</h1>
        <p class="lead">제품·기술 안내와 회사 소식을 모아 둔 곳입니다. 최신 글이 맨 위에 있습니다.</p>
      </div>
    </div>
  </section>

  <section class="section news-list-section" aria-label="소식 글 목록">
    <div class="container">
      ${posts.length ? `<p class="news-count">글 ${posts.length}개</p>
      <div class="news-grid">
        ${posts.map(card).join('\n        ')}
      </div>` : '<p class="news-empty">아직 올라온 소식이 없습니다.</p>'}
    </div>
  </section>

  <section class="section section--soft news-cta" aria-labelledby="news-cta-title">
    <div class="container news-cta-inner">
      <div>
        <p class="overline">Contact</p>
        <h2 id="news-cta-title" class="h-section">궁금한 점은 바로 물어보세요</h2>
      </div>
      <div class="btn-row">
        <a class="btn btn-primary" href="contact.html">문의하기 ${ARROW}</a>
        <a class="btn btn-ghost" href="products.html">제품 보기</a>
      </div>
    </div>
  </section>`;
write(path.join(DIST, 'news.html'), pageShell({
  title: `소식 · 제품·기술 안내와 회사 소식 | ${BRAND}`,
  description: '대한세라믹스의 제품·기술 안내와 회사 소식을 모아 둔 페이지입니다.',
  canonical: SITE_URL + '/news.html',
  ogType: 'website',
  ogImage: SITE_URL + '/images/hero.jpg',
  body: listBody,
  current: true
}));

/* ================================================================
 * 4. 글 상세 페이지
 * ================================================================ */
for (const post of posts) {
  const canonical = SITE_URL + '/' + post.url;
  const description = post.summary || post.title;
  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    datePublished: post.date,
    ...(post.summary ? { description: post.summary } : {}),
    ...(post.image ? { image: absUrl(post.image) } : {}),
    publisher: { '@type': 'Organization', name: PUBLISHER }
  };
  const related = post.related.map((r) => `<a class="news-rel" href="${r.href}"><span>관련 페이지</span><strong>${esc(r.label)}</strong>${ARROW}</a>`).join('\n          ');
  const body = `  <article class="news-article">
    <header class="page-hero news-hero news-hero--post">
      <div class="container news-narrow">
        <nav class="breadcrumb" aria-label="현재 위치"><a href="index.html">홈</a><span aria-hidden="true">›</span><a href="news.html">소식</a><span aria-hidden="true">›</span><span>${esc(post.title)}</span></nav>
        <p class="news-meta">${post.category ? `<span class="news-cat">${esc(post.category)}</span>` : ''}<time datetime="${post.date}">${fmtDate(post.date)}</time></p>
        <h1>${esc(post.title)}</h1>
        ${post.summary ? `<p class="lead">${esc(post.summary)}</p>` : ''}
      </div>
    </header>
    ${post.image ? `<div class="container news-narrow news-cover"><img src="${esc(post.image)}" alt="${esc(post.title)} 대표 이미지"></div>` : ''}
    <div class="container news-narrow">
      <div class="prose">
${markdown(post.body, post.title, post.file)}
      </div>

      <aside class="news-after" aria-label="관련 페이지와 문의">
        <h2 class="news-after-title">이 글과 관련된 페이지</h2>
        <div class="news-rels">
          ${related}
        </div>
        <div class="news-ask">
          <p>궁금한 점이 있으시면 편하게 문의해 주세요.</p>
          <div class="btn-row">
            <a class="btn btn-primary" href="contact.html">문의하기 ${ARROW}</a>
            <a class="btn btn-ghost" href="news.html">소식 목록으로</a>
          </div>
        </div>
      </aside>
    </div>
  </article>`;
  write(path.join(DIST, post.url), pageShell({
    title: `${post.title} | ${BRAND} 소식`,
    description,
    canonical,
    ogType: 'article',
    ogImage: post.image ? absUrl(post.image) : SITE_URL + '/images/hero.jpg',
    jsonld,
    body
  }));
}

/* ================================================================
 * 5. sitemap.xml, robots.txt
 * ================================================================ */
let sitemap = fs.existsSync(path.join(ROOT, 'sitemap.xml')) ? read(path.join(ROOT, 'sitemap.xml')) : '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n';
sitemap = sitemap.split(ORIGINAL_URL).join(SITE_URL);
const today = new Date().toISOString().slice(0, 10);
const newsUrls = [`  <url><loc>${SITE_URL}/news.html</loc><lastmod>${posts[0] ? posts[0].date : today}</lastmod><priority>0.7</priority></url>`]
  .concat(posts.map((p) => `  <url><loc>${SITE_URL}/${p.url}</loc><lastmod>${p.date}</lastmod><priority>0.6</priority></url>`));
sitemap = sitemap.replace(/\s*<\/urlset>/, '\n  <!-- 소식 (build_site.js가 자동으로 넣음) -->\n' + newsUrls.join('\n') + '\n</urlset>');
write(path.join(DIST, 'sitemap.xml'), sitemap);

let robots = fs.existsSync(path.join(ROOT, 'robots.txt')) ? read(path.join(ROOT, 'robots.txt')) : 'User-agent: *\nAllow: /\n';
robots = robots.split(ORIGINAL_URL).join(SITE_URL);
if (!/Disallow:\s*\/admin/.test(robots)) robots = robots.replace(/(Allow: \/\s*\n)/, '$1Disallow: /admin/\n');
write(path.join(DIST, 'robots.txt'), robots);

/* ================================================================
 * 6. 결과 알림
 * ================================================================ */
console.log('완료: dist 폴더를 만들었습니다.');
console.log(`  공개 주소: ${SITE_URL}`);
console.log(`  소식 글: ${posts.length}개 (임시저장으로 숨긴 글 ${draftCount}개)`);
posts.forEach((p) => console.log(`   - ${p.date}  ${p.title}  →  ${p.url}`));
if (warnings.length) { console.log('확인해 주세요:'); warnings.forEach((w) => console.log('  ! ' + w)); }
