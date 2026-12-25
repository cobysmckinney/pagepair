// Both documents stay in inert HTML templates. No nodes from a source page
// are ever attached to the live document or executed.
(() => {
  "use strict";
  const tidy = text => (text || "").replace(/\s+/g, " ").trim();
  const unique = values => Array.from(new Set(values));
  const webURL = (raw, base) => {
    try {
      const url = new URL(raw, base);
      if (/^https?:$/.test(url.protocol) && !url.username && !url.password) return url;
    } catch { /* Not a web URL. */ }
    return null;
  };
  const slash = /\/{2,}/g;
  function read(source, address, label) {
    const url = webURL(address);
    if (!url) throw new Error('Enter a full http or https URL for the ' + label + ' page.');
    if (!source.trim()) throw new Error('Open or paste HTML for the ' + label + ' page.');
    if (source.length > 2 * 1024 * 1024) throw new Error('Use a smaller HTML file (up to 2 MB per page).');
    const tpl = document.createElement('template');
    tpl.innerHTML = source;
    const root = tpl.content;
    const all = sel => Array.from(root.querySelectorAll(sel));
    if (!root.querySelector('*')) throw new Error('The ' + label + ' page needs HTML markup.');
    const base = webURL(root.querySelector('base[href]')?.getAttribute('href') || '', url) || url;
    const canon = all('link[rel~="canonical" i][href]').map(el => {
      const raw = el.getAttribute('href').trim();
      return raw ? webURL(raw, base) : null;
    });
    const directives = all('meta[name="robots" i], meta[name="googlebot" i]')
      .flatMap(el => (el.getAttribute('content') || '').toLowerCase().split(/[\s,]+/));
    const links = [], quote = [], phones = [], forms = [];
    for (const anchor of all('a[href]')) {
      const raw = anchor.getAttribute('href').trim();
      if (/^tel:/i.test(raw)) phones.push(raw.slice(4).replace(/[^0-9]/g, ''));
      if (!raw || raw.startsWith('#')) continue;
      const target = webURL(raw, base);
      if (!target) continue;
      if (target.origin === url.origin) links.push(target.pathname);
      const name = [anchor.textContent, anchor.getAttribute('aria-label'), anchor.querySelector('img')?.alt, target.pathname].join(' ');
      if (/\b(?:quote|quotes|quotation|estimate|estimates)\b/i.test(name.replace(/[-_]/g,' '))) {
        quote.push(target.origin === url.origin ? target.pathname : target.origin + target.pathname);
      }
    }
    for (const f of all('form')) {
      if (f.getAttribute("role") === "search" || f.querySelector('[type="search"],[name="s"]')) continue;
      forms.push(f);
    }
    return {
      url, canon, noindex: directives.some(d => d === 'noindex' || d === 'none'),
      title: tidy(root.querySelector('title')?.textContent),
      heading: tidy(root.querySelector('h1')?.textContent),
      desc: tidy(root.querySelector('meta[name="description" i]')?.getAttribute('content')),
      phones: unique(phones.filter(Boolean)), forms: forms.length, quote: unique(quote),
      paths: unique(links), repeated: unique([url.pathname, ...links, ...canon.filter(Boolean).map(c => c.pathname)]).filter(p => /\/\//.test(p))
    };
  }
  function compare(current, proposed) {
    const a = read(current.html, current.url, 'current');
    const b = read(proposed.html, proposed.url, 'new');
    const rows = [];
    const add = (level,title,evidence,action) => rows.push({level,title,evidence,action});
    const fix = (...args) => add('Fix', ...args);
    const check = (...args) => add('Check', ...args);
    if (b.noindex) {
      if (a.noindex) check('Both pages block indexing','Both pages contain noindex or none','Keep this directive on private pages. Confirm whether the production page should be searchable.');
      else fix('Indexing disabled','New robots tag contains noindex' + (/(?:\bnoindex\b)/i.test(proposed.html) ? '' : ' or none'),
        'A staging site may need this setting. Check that the published version allows indexing if this is a public page. Also check HTTP headers separately.');
    }
    if (b.canon.length > 1) fix('Multiple canonicals', b.canon.length + ' canonical tags', 'Keep a single canonical link for the intended public URL.');
    if (b.canon.some(c=>!c)) fix('Invalid canonical', 'Empty or unsupported URL', 'Set the canonical link to the preferred public page address.');
    const canonical = b.canon[0];
    if (a.canon[0] && !b.canon.length) check('Canonical removed', a.canon[0].pathname, 'Confirm the published page identifies the preferred URL.');
    if (canonical && canonical.origin !== a.url.origin && canonical.origin !== a.canon[0]?.origin) {
      check('Canonical host changed', canonical.hostname, 'Check for a staging address and confirm any planned domain migration.');
    }
    if (canonical && a.canon[0] && canonical.pathname !== a.canon[0].pathname) {
      check('Canonical path changed', a.canon[0].pathname + ' → ' + canonical.pathname, 'Check the preferred path and the redirect from the original address.');
    }
    if (a.url.pathname !== b.url.pathname) check('Page path changed', a.url.pathname + ' → ' + b.url.pathname, 'Verify the redirect on a staging copy and update internal links.');
    if (a.title && !b.title) fix('Page title removed', a.title, 'Give the page a descriptive title before publishing.');
    else if (a.title && b.title !== a.title) check('Page title changed', a.title + ' → ' + b.title, 'Confirm the new title still describes the service and location.');
    if (a.heading && !b.heading) check('Main heading removed', a.heading, 'Restore a descriptive first-level heading or check the rendered page for a client-side heading.');
    if (a.desc && !b.desc) check('Description removed', a.desc, 'Review the new search snippet and consider restoring the page description.');
    if (a.forms > b.forms) check('Fewer forms', a.forms + ' → ' + b.forms, 'Test the intended form on staging. Embedded or dynamically added forms may be missing from source HTML.');
    if (a.phones.length && !b.phones.length) check('Phone link removed', 'No tel link found', 'Confirm visitors on mobile can still call the business.');
    const removedQuotes = a.quote.filter(p=>!b.quote.some(q=>q.replace(slash,'/') === p.replace(slash,'/')));
    if (removedQuotes.length && !b.quote.length) fix('Quote link removed', removedQuotes.join(', '), 'Check the mobile and desktop navigation for a working quote link. If a button replaced it, test the full interaction on staging.');
    else if (removedQuotes.length) check('Quote destination changed', removedQuotes.join(', '), 'Confirm the replacement reaches the intended quote workflow.');
    for (const p of b.repeated) check('Repeated slash in path',p,'Check the intended address. Update the link at its source, then verify any redirects and canonical URL. Some servers distinguish these paths.');
    const normalized = new Set(b.paths.map(p => p.replace(slash,'/')));
    const removed = a.paths.filter(p => !normalized.has(p.replace(slash,'/')) && !a.quote.includes(p));
    if (removed.length) check('Internal links removed',removed.length + ' distinct ' + (removed.length === 1 ? 'path' : 'paths'),
      'Check whether these destinations should still be linked from this page. ' + removed.join(', '));
    return rows.sort((x,y) => Number(x.level === 'Check') - Number(y.level === 'Check'));
  }
  const cell = item => {
    let s = String(item ?? '');
    if (/^[\s\uFEFF]*[=+@\-＝＋－＠]/u.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"','""') + '"';
  };
  const csv = rows => [['Priority','Finding','Evidence','Next step'], ...rows.map(r=>[r.level,r.title,r.evidence,r.action])].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
  window.Pagepair = Object.freeze({ compare, csv });
})();
