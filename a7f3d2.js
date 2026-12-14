(function () {
  const BASE = 'https://cup2d.com';
  const IMG_HEADERS = { Referer: BASE + '/' };

  function absUrl(u) {
    if (!u) return '';
    u = String(u).trim();
    if (!u || u.startsWith('data:')) return '';
    if (u.startsWith('//')) return 'https:' + u;
    if (u.startsWith('/')) return BASE + u;
    return u;
  }

  function cleanText(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function extractId(href) {
    const u = absUrl(href);
    if (!u) return '';
    try {
      const m = u.match(/^https?:\/\/(?:www\.)?cup2d\.com\/([^?#]+?)\/?$/i);
      return m ? m[1] : u;
    } catch (_) {
      return u;
    }
  }

  function parseList(html) {
    const doc = Park.html.parse(html);
    const items = [];
    const cards = doc.querySelectorAll('div.gridshow-grid-post');
    for (const card of cards) {
      const titleLink = card.querySelector('h3.gridshow-grid-post-title a');
      const thumbLink = card.querySelector('a.gridshow-grid-post-thumbnail-link');
      const link = titleLink || thumbLink;
      if (!link) continue;

      const href = link.getAttribute('href') || '';
      const id = extractId(href);
      const title = cleanText(
        Park.html.text(titleLink) || link.getAttribute('title') || ''
      );
      if (!id || !title || /^Protected:/i.test(title)) continue;

      const img = card.querySelector('img.gridshow-grid-post-thumbnail-img, .gridshow-grid-post-thumbnail img');
      const cover = img
        ? absUrl(
            img.getAttribute('data-lazy-src') ||
              img.getAttribute('data-src') ||
              img.getAttribute('src') ||
              ''
          )
        : '';

      items.push({ id, title, cover });
    }
    const hasNext = !!doc.querySelector('nav.navigation.pagination .nav-links a.next.page-numbers');
    return { items, hasNext };
  }

  function detailUrl(id) {
    if (/^https?:\/\//i.test(id)) return id;
    return `${BASE}/${String(id).replace(/^\/+|\/+$/g, '')}/`;
  }

  function extractDetailImages(doc) {
    const urls = [];
    const seen = new Set();
    const imgs = doc.querySelectorAll('.entry-content a > img:not(.relpost-block-single-image)');
    for (const img of imgs) {
      if (img.closest && img.closest('.relpost-thumb-wrapper')) continue;
      const parentA = img.parentElement;
      const raw =
        img.getAttribute('data-high-res-src') ||
        (parentA && parentA.tagName === 'A' ? parentA.getAttribute('href') : '') ||
        img.getAttribute('data-lazy-src') ||
        img.getAttribute('data-src') ||
        img.getAttribute('src') ||
        '';
      const u = absUrl(raw);
      if (!u || seen.has(u)) continue;
      seen.add(u);
      urls.push(u);
    }
    return urls;
  }

  Park.register({
    key: 'cup2d',
    name: 'Cup2D',
    version: '0.1.0',
    minAppVersion: '0.15.6',
    type: 'comic',
    category: 'gallery',
    homepage: BASE,
    domains: ['cup2d.com'],
    defaultFeed: 'latest',
    feeds: [{ key: 'latest', label: '最新' }],
    imageHeaders: IMG_HEADERS,
    network: { mode: 'auto' },
    linkPatterns: ['^https?://(?:www\\.)?cup2d\\.com/([^/?#]+)/?$'],
    description: 'Cup2D 公开图集（自动跳过密码保护帖）',

    async feed(key, { page = 1 } = {}) {
      const p = Math.max(1, Number(page) || 1);
      const url = p === 1 ? `${BASE}/` : `${BASE}/page/${p}/`;
      const html = await this.http.text(url);
      const res = parseList(html);
      return { items: res.items, page: p, hasNext: res.hasNext };
    },

    async search(keyword, { page = 1 } = {}) {
      const p = Math.max(1, Number(page) || 1);
      const q = encodeURIComponent(String(keyword || '').trim());
      const url = p === 1 ? `${BASE}/?s=${q}` : `${BASE}/page/${p}/?s=${q}`;
      const html = await this.http.text(url);
      const res = parseList(html);
      return { items: res.items, page: p, hasNext: res.hasNext };
    },

    async detail(id) {
      const url = detailUrl(id);
      const html = await this.http.text(url);
      const doc = Park.html.parse(html);

      const titleNode =
        doc.querySelector('article.gridshow-post-singular h1.post-title.entry-title') ||
        doc.querySelector('h1.entry-title');
      const title = cleanText(Park.html.text(titleNode));

      const images = extractDetailImages(doc);
      const tagNodes = doc.querySelectorAll(
        'footer.gridshow-entry-footer .gridshow-tags-links a[rel="tag"], .gridshow-entry-meta-single-cats a'
      );
      const tagList = [];
      const seenTag = new Set();
      for (const a of tagNodes) {
        const name = cleanText(Park.html.text(a));
        if (!name || seenTag.has(name)) continue;
        seenTag.add(name);
        tagList.push({ name, keyword: name });
      }

      return {
        id: extractId(url),
        url,
        title,
        cover: images[0] || '',
        pages: images.length || undefined,
        tags: tagList.length ? [{ namespace: 'tag', label: '标签', tags: tagList }] : [],
        chapters: null,
        singleChapterId: 'default',
      };
    },

    async chapter(id) {
      const url = detailUrl(id);
      const html = await this.http.text(url);
      const doc = Park.html.parse(html);
      const images = extractDetailImages(doc);
      return {
        pages: images.map((u) => ({ url: u, headers: IMG_HEADERS })),
      };
    },
  });
})();
