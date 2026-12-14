(function () {
  const BASE = 'https://www.cool18.com/bbs2';
  const IMG_HEADERS = { Referer: BASE + '/' };

  function absUrl(u) {
    if (!u) return '';
    u = String(u).trim();
    if (!u || u.startsWith('data:')) return '';
    if (u.startsWith('//')) return 'https:' + u;
    if (u.startsWith('/')) return 'https://www.cool18.com' + u;
    if (!/^https?:\/\//i.test(u)) return `${BASE}/${u.replace(/^\.\//, '')}`;
    return u;
  }

  function cleanText(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function extractTid(href) {
    const m = String(href || '').match(/[?&]tid=(\d+)/i);
    return m ? m[1] : '';
  }

  Park.register({
    key: 'cool18_gold',
    name: 'Cool18 情色靓影',
    version: '0.1.0',
    minAppVersion: '0.15.6',
    type: 'comic',
    category: 'gallery',
    homepage: `${BASE}/index.php?app=forum&act=gold`,
    domains: ['www.cool18.com', 'cool18.com'],
    defaultFeed: 'gold',
    feeds: [{ key: 'gold', label: '精华' }],
    imageHeaders: IMG_HEADERS,
    network: { mode: 'auto' },
    linkPatterns: ['^https?://(?:www\\.)?cool18\\.com/bbs2/index\\.php\\?[^#]*\\btid=(\\d+)'],
    description: 'Cool18 情色靓影精华区图集',

    async feed(key, { page = 1 } = {}) {
      const p = Math.max(1, Number(page) || 1);
      const url =
        p === 1
          ? `${BASE}/index.php?app=forum&act=gold`
          : `${BASE}/index.php?app=forum&act=gold&p=${p}`;
      const html = await this.http.text(url);
      const doc = Park.html.parse(html);
      const items = [];
      const links = doc.querySelectorAll('ul.post-list li.post-item > a');
      for (const a of links) {
        const href = a.getAttribute('href') || '';
        const tid = extractTid(href);
        const title = cleanText(Park.html.text(a));
        if (!tid || !title) continue;
        items.push({ id: tid, title, cover: '' });
      }
      const hasNext = !!doc.querySelector('nav.pagination-bar a.next');
      return { items, page: p, hasNext };
    },

    async detail(id) {
      const tid = String(id || '').trim();
      const url = `${BASE}/index.php?app=forum&act=threadview&tid=${encodeURIComponent(tid)}`;
      const html = await this.http.text(url);
      const doc = Park.html.parse(html);

      const titleNode =
        doc.querySelector('.title-section h1.main-title') ||
        doc.querySelector('h1.main-title');
      const title = cleanText(Park.html.text(titleNode)) || tid;

      const urls = [];
      const seen = new Set();
      const imgs = doc.querySelectorAll('#content-section pre img, #content-section img[data-fancybox="gallery"]');
      for (const img of imgs) {
        const u = absUrl(img.getAttribute('src') || '');
        if (!u || seen.has(u)) continue;
        seen.add(u);
        urls.push(u);
      }

      return {
        id: tid,
        url,
        title,
        cover: urls[0] || '',
        pages: urls.length || undefined,
        chapters: null,
        singleChapterId: 'default',
      };
    },

    async chapter(id) {
      const tid = String(id || '').trim();
      const url = `${BASE}/index.php?app=forum&act=threadview&tid=${encodeURIComponent(tid)}`;
      const html = await this.http.text(url);
      const doc = Park.html.parse(html);
      const urls = [];
      const seen = new Set();
      const imgs = doc.querySelectorAll('#content-section pre img, #content-section img[data-fancybox="gallery"]');
      for (const img of imgs) {
        const u = absUrl(img.getAttribute('src') || '');
        if (!u || seen.has(u)) continue;
        seen.add(u);
        urls.push(u);
      }
      return {
        pages: urls.map((u) => ({ url: u, headers: IMG_HEADERS })),
      };
    },
  });
})();
