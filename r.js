// Runs on the manhwa page on the iPad (loaded by the "รีโมท" bookmarklet, which sets window.__MR_K).
// The iPhone connects straight to this page over WebRTC (PeerJS); the PeerJS server is only used to find each other.
(function () {
var K = window.__MR_K;
if (window.__mr) { window.__mr.show(); return; }
var mr = window.__mr = {};
var Z = 2147483647;
var PEERJS = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
// the browser refuses to run PeerJS unless it is byte-for-byte this exact reviewed file
var PEERJS_SRI = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu';

// ---------- little badge + toast ----------
var badge = document.createElement('div');
badge.setAttribute('style', 'position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:' + Z + ';' +
  'font:600 14px/1.3 -apple-system,system-ui,sans-serif;color:#fff;background:rgba(17,19,23,.88);padding:8px 12px;' +
  'border-radius:999px;box-shadow:0 2px 10px rgba(0,0,0,.35);transition:opacity .4s;max-width:80vw;cursor:pointer');
var toastEl = document.createElement('div');
toastEl.setAttribute('style', 'position:fixed;left:50%;top:40%;transform:translate(-50%,-50%);z-index:' + Z + ';' +
  'font:700 22px/1.3 -apple-system,system-ui,sans-serif;color:#fff;background:rgba(17,19,23,.9);padding:14px 22px;' +
  'border-radius:16px;opacity:0;transition:opacity .4s;pointer-events:none;text-align:center;max-width:80vw');
var dimTimer = 0;
// outside <body>, so zooming the page (which scales <body>) never scales or moves them
document.documentElement.appendChild(badge); document.documentElement.appendChild(toastEl);
function setBadge(txt, keep) {
  badge.textContent = txt; badge.style.opacity = '1';
  clearTimeout(dimTimer);
  if (!keep) dimTimer = setTimeout(function () { badge.style.opacity = '0.25'; }, 2500);
}
function toast(txt, ms) {
  toastEl.textContent = txt; toastEl.style.opacity = '1';
  clearTimeout(toastEl._t); toastEl._t = setTimeout(function () { toastEl.style.opacity = '0'; }, ms || 1200);
}
badge.addEventListener('click', function () { badge.style.opacity = badge.style.opacity === '1' ? '0.25' : '1'; });
mr.show = function () { setBadge(badge.textContent); };
if (!K) { setBadge('รีโมท: bookmarklet ไม่มีรหัสคู่ — คัดลอกโค้ดใหม่จากหน้ารีโมทบน iPhone', true); return; }
setBadge('รีโมท: กำลังเริ่ม…', true);

// ---------- current page: the top page, or the chapter frame ----------
var frame = null;
function win() {
  if (frame) { try { if (frame.contentDocument && frame.contentDocument.body) return frame.contentWindow; } catch (e) {} }
  return window;
}
function doc() { return win().document; }

// ---------- which element scrolls? ----------
var target = null, targetDoc = null;
function findScroller() {
  var w = win(), d = w.document, se = d.scrollingElement || d.documentElement;
  if (se.scrollHeight > w.innerHeight + 50) return se;
  var best = se, bestH = 0, all = d.querySelectorAll('body *');
  for (var i = 0; i < all.length; i++) {
    var el = all[i];
    if (el.scrollHeight <= el.clientHeight + 50 || el.clientHeight < w.innerHeight * 0.4) continue;
    var oy = w.getComputedStyle(el).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && el.clientHeight > bestH) { best = el; bestH = el.clientHeight; }
  }
  return best;
}
function tgt() {
  var d = doc();
  if (!target || targetDoc !== d || !d.contains(target)) {
    target = findScroller(); targetDoc = d;
    // sites with "scroll-behavior: smooth" restart their animation on every tiny step and barely move
    try { target.style.setProperty('scroll-behavior', 'auto', 'important'); d.documentElement.style.setProperty('scroll-behavior', 'auto', 'important'); } catch (e) {}
    if (zoom !== 1) setZoom(zoom, zoom);   // a new chapter keeps the zoom level
  }
  return target;
}

// ---------- zoom (pinch on the phone): scale the content from its top-left corner ----------
// The scaled content still scrolls normally; two-finger drags on the phone move it sideways.
var zoom = 1, zoomPend = 1, zoomEls = [];
try { var zs = +localStorage.getItem('__mr_zoom'); if (zs >= 1 && zs <= 4) zoom = zs; } catch (e) {}
function zoomTargets(t) {
  var d = t.ownerDocument;
  if (t === (d.scrollingElement || d.documentElement) || t === d.body || t === d.documentElement) return d.body ? [d.body] : [];
  return Array.prototype.slice.call(t.children);
}
function setZoom(z, z0) {
  var t = target, els = zoomTargets(t), i;
  var cw = t.clientWidth, ch = t.clientHeight;
  var cx = (t.scrollLeft + cw / 2) / z0, cy = (t.scrollTop + ch / 2) / z0;   // the point at the middle of the screen
  for (i = 0; i < zoomEls.length; i++) if (els.indexOf(zoomEls[i]) < 0) { zoomEls[i].style.removeProperty('transform'); zoomEls[i].style.removeProperty('transform-origin'); }
  for (i = 0; i < els.length; i++) {
    if (z === 1) { els[i].style.removeProperty('transform'); els[i].style.removeProperty('transform-origin'); }
    else { els[i].style.setProperty('transform-origin', '0 0', 'important'); els[i].style.setProperty('transform', 'scale(' + z + ')', 'important'); }
  }
  zoomEls = els;
  t.scrollLeft = Math.max(0, cx * z - cw / 2);   // keep that same point in the middle
  t.scrollTop = Math.max(0, cy * z - ch / 2);
}
function zoomStep() {
  var z = Math.max(1, Math.min(4, zoom * zoomPend)); zoomPend = 1;
  if (z < 1.04) z = 1;                              // pinched back out: exactly normal size
  if (Math.abs(z - zoom) < 0.001) return;
  tgt(); setZoom(z, zoom); zoom = z;
  try { localStorage.setItem('__mr_zoom', String(z)); } catch (e) {}
  setBadge('ซูม ' + Math.round(z * 100) + '%');
}

// ---------- smooth motion loop ----------
var pending = 0, pendingX = 0, acc = 0, accX = 0, last = performance.now();
function tick(now) {
  requestAnimationFrame(tick);   // schedule first, so a page mid-load can never stop the loop
  var dt = Math.min(64, now - last); last = now;
  try { step(dt); } catch (e) { target = null; }
}
function step() {
  if (zoomPend !== 1) zoomStep();
  if (pendingX) {
    var sx = Math.abs(pendingX) < 2 ? pendingX : pendingX * 0.35; pendingX -= sx;
    accX += sx;
    var wx = accX < 0 ? Math.ceil(accX) : Math.floor(accX);
    if (wx) { accX -= wx; tgt().scrollLeft += wx; }
  }
  if (!pending) return;
  var s = Math.abs(pending) < 2 ? pending : pending * 0.35; pending -= s;
  acc += s;
  var whole = acc < 0 ? Math.ceil(acc) : Math.floor(acc);
  if (whole) { acc -= whole; try { tgt().scrollTop += whole; } catch (e) { target = null; } }
}
requestAnimationFrame(tick);
if (zoom !== 1) setTimeout(function () { try { tgt(); } catch (e) {} }, 800);   // zoom level kept from before

// ---------- next / previous chapter ----------
var NEXT = /(next|ถัดไป|ต่อไป|ตอนต่อ|下一|다음|›|»|→|>>)/i;
var PREV = /(prev|previous|ก่อนหน้า|ย้อนกลับ|ตอนก่อน|上一|이전|‹|«|←|<<)/i;
var CHAP = /(chapter|chap|ch[-_.]?\d|ep(isode)?[-_.]?\d|ตอน)/i;
// Reader themes like MangaReader (mangakimi and many Thai sites) keep the real chapter links in page data:
// ts_reader.run({"prevUrl":"…","nextUrl":"…"}), and their buttons are only "#/next/". Only same-site http(s) links are used.
function dataUrl(w, d, dir) {
  var key = dir === 'next' ? 'nextUrl' : 'prevUrl', v = null;
  try { var p = w.ts_reader && w.ts_reader.params; if (p && typeof p[key] === 'string') v = p[key]; } catch (e) {}
  if (v === null) {
    var rx = new RegExp('"' + key + '"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"'), ss = d.querySelectorAll('script:not([src])');
    for (var i = 0; i < ss.length; i++) {
      var m = ss[i].textContent.match(rx);
      if (m) { try { v = JSON.parse('"' + m[1] + '"'); } catch (e) {} break; }
    }
  }
  if (v === null) return null;          // no such data on this site
  if (!v) return '';                    // the site says there is no next/previous chapter
  try { var u = new URL(v, d.URL); if (/^https?:$/.test(u.protocol) && u.origin === w.location.origin) return u.href; } catch (e) {}
  return null;
}
function findTarget(dir) {
  var w = win(), d = w.document, here = w.location.href.split('#')[0];
  var sameUrl = function (u) { return u.split('#')[0] === here; };
  var re = dir === 'next' ? NEXT : PREV, other = dir === 'next' ? PREV : NEXT;
  var du = dataUrl(w, d, dir);
  if (du === '') return null;
  if (du && !sameUrl(du)) return { url: du };
  var rel = d.querySelector(dir === 'next' ? 'a[rel~="next"][href],link[rel~="next"][href]' : 'a[rel~="prev"][href],link[rel~="prev"][href]');
  if (rel && !sameUrl(rel.href)) return { url: rel.href };
  var els = d.querySelectorAll('a[href],button,[role="button"]'), best = null, bestScore = 0;
  for (var i = 0; i < els.length; i++) {
    var el = els[i], href = el.href || '';
    if (el.tagName === 'A' && (!href || /^javascript:/i.test(href) || sameUrl(href))) continue;
    var text = (el.textContent || '').trim().slice(0, 40) + ' ' + (el.getAttribute('aria-label') || '') + ' ' + (el.title || '');
    var cls = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '') + ' ' + (el.id || '');
    var score = 0;
    if (re.test(text)) score += 4;
    if (re.test(cls)) score += 3;
    if (other.test(text) || other.test(cls)) score -= 5;
    if (score <= 0) continue;
    if (CHAP.test(href + ' ' + text)) score += 1;
    var r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) score -= 2;
    if (score > bestScore) { bestScore = score; best = el; }
  }
  if (best && bestScore >= 3) return best.tagName === 'A' && best.href ? { url: best.href } : { click: best };
  // last resort: bump the chapter number in the address, e.g. chapter-12 -> chapter-13
  var loc = w.location, rx = /^(.*?(?:chapter|chap|ch|episode|ep|ตอนที่|ตอน)[-_\/.]?)(\d+)(.*)$/i;
  var m = loc.pathname.match(rx) || decodeURIComponent(loc.pathname).match(rx);
  if (m) {
    var n = parseInt(m[2], 10) + (dir === 'next' ? 1 : -1);
    if (n >= 0) {
      var num = String(n); while (num.length < m[2].length) num = '0' + num;
      return { url: loc.origin + m[1] + num + m[3] + loc.search };
    }
  }
  return null;
}

// Open a chapter in a full-screen frame. Falls back to a normal page load if the site refuses frames.
var poll = 0, shownDoc = null;
function frameDoc() { try { var d = frame.contentDocument; return d && d.URL !== 'about:blank' ? d : null; } catch (e) { return null; } }
function giveUp(url) {
  clearInterval(poll);
  toast('เว็บนี้ไม่ให้โหลดในหน้าเดิม — โหลดใหม่ทั้งหน้า (กด bookmarklet อีกครั้ง)', 3000);
  setTimeout(function () { location.href = url; }, 800);
}
function ready(d) {   // the new chapter's page is parsed (images keep loading on their own)
  clearInterval(poll);
  if (d === shownDoc) return;
  shownDoc = d; target = null;
  if (zoom !== 1) setTimeout(function () { if (shownDoc === d) { target = null; try { tgt(); } catch (e) {} } }, 1500);   // zoom the new chapter too
  try { history.replaceState(null, '', d.URL); } catch (e) {}
  document.title = d.title;
  toast(d.title.slice(0, 60) || 'ตอนใหม่');
  sendTitle();
}
function openInFrame(url) {
  if (new URL(url, location.href).origin !== location.origin) { location.href = url; return; }
  pending = 0; target = null;
  toast('กำลังโหลดตอน…', 2500);
  if (!frame) {
    frame = document.createElement('iframe');
    frame.setAttribute('style', 'position:fixed;inset:0;width:100%;height:100%;border:0;margin:0;padding:0;background:#fff;z-index:' + (Z - 1));
    frame.addEventListener('load', function () {   // also fires when you tap links inside the frame
      var d = null;
      try { d = frame.contentDocument; } catch (e) {}
      if (!d) return giveUp(frame.src);            // the site refused to be framed (error page is cross-origin)
      if (d.URL === 'about:blank' || !d.body) return; // the empty frame before the chapter arrives
      ready(d);
    });
    document.documentElement.style.overflow = 'hidden';
    document.body.appendChild(frame);
  }
  var old = frameDoc(), started = Date.now();
  frame.src = url;
  clearInterval(poll);
  poll = setInterval(function () {
    var d = frameDoc();
    if (d && d !== old && d.readyState !== 'loading') ready(d);
    else if (Date.now() - started > 30000) giveUp(url);   // nothing usable after 30 s
  }, 250);
}

function goChapter(dir, mode) {
  var t = findTarget(dir);
  if (!t) { toast('หาปุ่ม' + (dir === 'next' ? 'ตอนถัดไป' : 'ตอนก่อน') + 'ไม่เจอ'); return; }
  if (t.click) {
    t.click.click(); toast(dir === 'next' ? 'ตอนถัดไป ▶' : '◀ ตอนก่อน');
    setTimeout(function () { target = null; sendTitle(); }, 1500); return;
  }
  if (mode === 'full') { location.href = t.url; return; }
  openInFrame(t.url);
}

// ---------- search a story / pick a chapter ----------
// Works on MangaReader-theme sites (mangakimi, dark-manga and many Thai sites) and comix.
// The phone only ever sends a search text or a number from a list this page made itself; every link opened
// here was read from the same site, and only same-site http(s) links are kept.
function sameSite(u, base) {
  try { var x = new URL(u, base); if (/^https?:$/.test(x.protocol) && x.origin === location.origin) return x.href; } catch (e) {}
  return null;
}
function txt(el) {   // text with a space between parts ("Ch.198" + "Epilogue" -> "Ch.198 Epilogue")
  var out = [];
  (function walk(n) { if (n.nodeType === 3) out.push(n.nodeValue); else for (var c = n.firstChild; c; c = c.nextSibling) walk(c); })(el);
  return clean(out.join(' '));
}
function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 120); }
function collect(nodes, base, label) {
  var out = [], seen = {};
  for (var i = 0; i < nodes.length && out.length < 1500; i++) {
    var u = sameSite(nodes[i].getAttribute('href'), base), t = clean(label(nodes[i]));
    if (!u || !t) continue;
    var key = u.split('#')[0];
    if (seen[key]) continue; seen[key] = 1;
    out.push({ t: t, u: u });
  }
  return out;
}
var SITES = {
  mr: {   // WordPress "MangaReader" theme: plain HTML pages
    search: function (q) { return location.origin + '/?s=' + encodeURIComponent(q); },
    results: function (d, base) {
      return collect(d.querySelectorAll('.bsx a[href], .listupd .bs a[href]'), base, function (a) {
        return a.getAttribute('title') || txt(a.querySelector('.tt') || a);
      });
    },
    seriesOf: function (d, base) {
      if (d.querySelector('#chapterlist')) return base.split('#')[0];
      var a = d.querySelector('.allc a[href]'); if (a) return sameSite(a.getAttribute('href'), base);
      var bs = d.querySelectorAll('.ts-breadcrumb a[href]');
      for (var i = 0; i < bs.length; i++) {
        var u = sameSite(bs[i].getAttribute('href'), base);
        if (u && u !== location.origin + '/' && u.split('#')[0] !== base.split('#')[0]) return u;
      }
      return null;
    },
    chapters: function (d, base) {
      return collect(d.querySelectorAll('#chapterlist li a[href]'), base, function (a) { return txt(a.querySelector('.chapternum') || a); });
    },
    pageUrl: function (s) { return s; }
  },
  comix: {   // pages are built by JavaScript, so they are read from an invisible frame
    live: true,
    search: function (q) { return location.origin + '/browse?q=' + encodeURIComponent(q) + '&sort=relevance%3Adesc'; },
    results: function (d, base) {
      var as = d.querySelectorAll('main a[href^="/title/"]'), keep = [];
      for (var i = 0; i < as.length; i++) if (as[i].querySelector('h1,h2,h3,h4')) keep.push(as[i]);
      return collect(keep, base, function (a) { return txt(a.querySelector('h1,h2,h3,h4')); });
    },
    seriesOf: function (d, base) {
      var m = new URL(base).pathname.match(/^\/title\/[^\/]+/);
      return m ? location.origin + m[0] : null;
    },
    chapters: function (d, base) {   // one row per uploader; rows with the same label are merged later
      return collect(d.querySelectorAll('a.mchap-row__primary[href]'), base, txt);
    },
    paged: true,
    gather: 1,   // site list pages read per page shown on the phone; the site blocks quick bursts, so one at a time
    nextBtn: function (d) {
      var bs = d.querySelectorAll('button');
      for (var i = 0; i < bs.length; i++) if ((bs[i].getAttribute('aria-label') || bs[i].textContent).trim() === 'Next page') return bs[i];
      return null;
    },
    pageUrl: function (s, p) { return s + '?page=' + p; },
    more: function (d) { var b = this.nextBtn(d); return !!(b && !b.disabled); }
  }
};
// rows with the same label (same chapter from different uploaders) become one; the one being read wins
function merge(rows, here) {
  var out = [], at = {};
  for (var i = 0; i < rows.length && out.length < 1500; i++) {
    var r = rows[i], k = r.t;
    if (at[k] === undefined) { at[k] = out.length; out.push(r); }
    else if (r.u.split('#')[0] === here) out[at[k]] = r;
  }
  return out;
}
function siteKind() {
  var d = doc(), h = location.hostname;
  if (/(^|\.)comix\./.test(h) || d.querySelector('.mchap-row,[class*="rpage-"]')) return 'comix';
  if (/(^|\.)(mangakimi|dark-manga)\./.test(h) || d.querySelector('#chapterlist,.ts-breadcrumb,.allc,.bsx') || dataUrl(win(), d, 'next') !== null) return 'mr';
  return null;
}
function loadStatic(url, cb) {
  fetch(url, { credentials: 'same-origin' }).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.text();
  }).then(function (t) { cb(null, new DOMParser().parseFromString(t, 'text/html')); },
          function (e) { cb((e && e.message) || 'โหลดไม่ได้'); });
}
var scout = null;
function loadLive(url, ready, wait, cb) {
  if (scout) { try { scout.remove(); } catch (e) {} }
  var f = scout = document.createElement('iframe'), t0 = Date.now();
  f.setAttribute('style', 'position:fixed;left:0;top:0;width:1000px;height:800px;border:0;visibility:hidden;pointer-events:none;z-index:-1');
  f.src = url; document.body.appendChild(f);
  var iv = setInterval(function () {
    if (f !== scout) { clearInterval(iv); return; }
    var d = null; try { d = f.contentDocument; } catch (e) {}
    var got = false; try { got = !!(d && d.URL !== 'about:blank' && d.readyState !== 'loading' && ready(d)); } catch (e) {}
    if (!got && Date.now() - t0 < wait) return;
    clearInterval(iv);
    setTimeout(function () {   // let the list finish drawing
      var fin = function () { try { f.remove(); } catch (e) {} if (scout === f) scout = null; }, keep = false;
      try { keep = cb(got ? null : 'timeout', got ? f.contentDocument : null, f, fin) === true; }
      finally { if (!keep) fin(); }   // keep: the caller still reads the frame and calls fin() itself
    }, got ? 600 : 0);
  }, 300);
}
var lists = { series: [], chapters: [], seriesUrl: '' }, req = 0;
function reply(m) {
  for (var i = 0; i < conns.length; i++) { try { if (conns[i].open) conns[i].send(m); } catch (e) {} }
}
function looksLikeCheck(d) { return d && /just a moment|attention required|security check|cloudflare|กรุณารอ/i.test(d.title || ''); }
function doSearch(q) {
  var k = siteKind(), S = SITES[k], id = ++req;
  if (!S) { reply({ a: 'err', msg: 'เว็บนี้ยังค้นหาไม่ได้ (ใช้ได้กับ mangakimi, dark-manga, comix)' }); return; }
  var url = S.search(q);
  var done = function (err, d) {
    if (id !== req) return;
    var r = d ? S.results(d, url) : [];
    if (!r.length && (looksLikeCheck(d) || /HTTP 40[39]/.test(err || ''))) {
      openInFrame(url);   // show the site's own check on the iPad, for the person to answer there
      reply({ a: 'err', msg: 'เว็บขอให้ยืนยันว่าเป็นคน — ทำบน iPad แล้วกดค้นหาอีกครั้ง' });
      return;
    }
    if (!r.length) { reply({ a: 'err', msg: err && err !== 'timeout' ? 'ค้นหาไม่ได้ (' + err + ')' : 'ไม่เจอเรื่อง "' + q + '"' }); return; }
    lists.series = r.map(function (x) { return x.u; });
    reply({ a: 'list', kind: 'series', title: 'ผลค้นหา: ' + q, items: r.map(function (x) { return x.t; }) });
  };
  if (S.live) loadLive(url, function (d) { return S.results(d, d.URL).length; }, 12000, done);
  else loadStatic(url, done);
}
function showChapters(seriesUrl, page) {
  var k = siteKind(), S = SITES[k], id = ++req;
  if (!S) { reply({ a: 'err', msg: 'เว็บนี้ยังเลือกตอนไม่ได้' }); return; }
  page = S.paged ? page : 1;
  var g = S.gather || 1, url = S.pageUrl(seriesUrl, (page - 1) * g + 1);
  var here = win().location.href.split('#')[0];
  var finish = function (rows, d, more, err) {
    if (id !== req) return;
    var r = merge(rows, here);
    if (!r.length) { reply({ a: 'err', msg: looksLikeCheck(d) ? 'เว็บขอให้ยืนยันว่าเป็นคน — เปิดหน้าเว็บบน iPad ก่อน' : 'ไม่เจอรายชื่อตอน' + (err ? ' (' + err + ')' : '') }); return; }
    var cur = -1;
    for (var i = 0; i < r.length; i++) if (r[i].u.split('#')[0] === here) cur = i;
    var h = d && (d.querySelector('h1.entry-title, h1[itemprop="name"], .seriestuheader h1, main h1') || d.querySelector('h1'));
    lists.chapters = r.map(function (x) { return x.u; }); lists.seriesUrl = seriesUrl;
    reply({ a: 'list', kind: 'chapters', title: clean(h ? txt(h) : (d ? d.title : '')), items: r.map(function (x) { return x.t; }),
            cur: cur, page: S.paged ? page : 0, more: !!more });
  };
  if (!S.live) {
    loadStatic(url, function (err, d) { finish(d ? S.chapters(d, url) : [], d, false, err); });
    return;
  }
  // live site: read the first list page, then press the site's own "Next page" (g - 1) more times
  loadLive(url, function (d) { return S.chapters(d, d.URL).length; }, 15000, function (err, d, f, fin) {
    if (err || !d) { finish([], d, false, err); return; }
    var rows = [], n = 0, title = null;
    var firstHref = function (dd) { var a = dd && dd.querySelector('a.mchap-row__primary[href]'); return a ? a.getAttribute('href') : ''; };
    var step = function () {
      var dd = null; try { dd = f.contentDocument; } catch (e) {}
      if (id !== req || !dd) { fin(); return; }
      if (!title) title = dd.querySelector('main h1') ? dd : null;
      rows = rows.concat(S.chapters(dd, dd.URL));
      var btn = S.nextBtn(dd), more = !!(btn && !btn.disabled);
      if (!more || ++n >= g) { finish(rows, title || dd, more); fin(); return; }
      var first = firstHref(dd), t0 = Date.now();
      btn.click();
      var iv = setInterval(function () {
        var d2 = null; try { d2 = f.contentDocument; } catch (e) {}
        var h2 = firstHref(d2);
        if (h2 && h2 !== first) { clearInterval(iv); setTimeout(step, 400); }
        else if (Date.now() - t0 > 8000 || id !== req) { clearInterval(iv); finish(rows, title || d2, true); fin(); }
      }, 250);
    };
    step();
    return true;   // keep the frame until done
  });
}
// comix: the titles this iPad's account follows (all folders), read from the site's own "Followed Titles" page
function followCards(d) {
  var as = d.querySelectorAll('main a.card[href^="/title/"]'), keep = [];
  for (var i = 0; i < as.length; i++) if (as[i].querySelector('.card__title')) keep.push(as[i]);
  return collect(keep, d.URL, function (a) {
    var t = txt(a.querySelector('.card__title')), ch = a.querySelector('.card__ch');
    return ch ? t + ' · อ่านถึง ' + txt(ch) : t;
  });
}
function showFollowed() {
  var id = ++req;
  if (siteKind() !== 'comix') { reply({ a: 'err', msg: 'รายการที่ติดตามใช้ได้กับ comix — เปิดหน้า comix บน iPad ก่อน' }); return; }
  var url = location.origin + '/user?tab=titles';
  var done = function (rows, err) {
    if (id !== req) return;
    if (!rows.length) { reply({ a: 'err', msg: err ? 'โหลดรายการที่ติดตามไม่ได้ — ล็อกอิน comix บน iPad แล้วหรือยัง?' : 'ยังไม่มีเรื่องที่ติดตาม' }); return; }
    lists.series = rows.map(function (x) { return SITES.comix.seriesOf(null, x.u) || x.u; });
    reply({ a: 'list', kind: 'series', title: '📚 ที่ติดตาม (' + rows.length + ')', items: rows.map(function (x) { return x.t; }) });
  };
  loadLive(url, function (d) { return followCards(d).length || /titles? in your library/i.test(txt(d.querySelector('main') || d.body)); }, 12000, function (err, d, f, fin) {
    if (err || !d) { done([], err || 'x'); return; }
    var rows = [], n = 0, seen = {};
    var add = function (dd) { var r = followCards(dd); for (var i = 0; i < r.length; i++) if (!seen[r[i].u]) { seen[r[i].u] = 1; rows.push(r[i]); } };
    var step = function () {   // more than one page of titles: press the site's own "Next page"
      var dd = null; try { dd = f.contentDocument; } catch (e) {}
      if (id !== req || !dd) { fin(); return; }
      add(dd);
      var btn = SITES.comix.nextBtn(dd);
      if (!btn || btn.disabled || ++n >= 10) { done(rows); fin(); return; }
      var first = (dd.querySelector('main a.card[href^="/title/"]') || {}).href, t0 = Date.now();
      btn.click();
      var iv = setInterval(function () {
        var d2 = null; try { d2 = f.contentDocument; } catch (e) {}
        var h2 = d2 && (d2.querySelector('main a.card[href^="/title/"]') || {}).href;
        if (h2 && h2 !== first) { clearInterval(iv); setTimeout(step, 400); }
        else if (Date.now() - t0 > 8000 || id !== req) { clearInterval(iv); done(rows); fin(); }
      }, 250);
    };
    step();
    return true;
  });
}
function showCurrent() {
  var k = siteKind(), S = SITES[k];
  var s = S && S.seriesOf(doc(), win().location.href);
  if (!s) { reply({ a: 'err', msg: 'เปิดหน้าตอนหรือหน้าเรื่องบน iPad ก่อน หรือใช้ค้นหาเรื่อง' }); return; }
  showChapters(s, 1);
}

// The only things a connected phone can make this page do: scroll by a number of pixels, go to the
// next/previous chapter found on the site itself, search the site, or open an item from a list this page made.
// Nothing from the message is ever run, opened or inserted as HTML.
function onMessage(m) {
  if (!m || typeof m !== 'object') return;
  var mode = m.mode === 'full' ? 'full' : 'inplace';
  if (m.a === 'scroll') { var d = +m.d; if (isFinite(d)) pending = Math.max(-20000, Math.min(20000, pending + Math.max(-5000, Math.min(5000, d)))); }
  else if (m.a === 'chap') goChapter(m.dir === 'prev' ? 'prev' : 'next', mode);
  else if (m.a === 'zoom') { var f = +m.f; if (f > 0.5 && f < 2) zoomPend = Math.max(0.25, Math.min(4, zoomPend * f)); }
  else if (m.a === 'pan') { var dx = +m.dx; if (isFinite(dx)) pendingX = Math.max(-20000, Math.min(20000, pendingX + Math.max(-5000, Math.min(5000, dx)))); }
  else if (m.a === 'search') { var q = clean(m.q).slice(0, 100); if (q) doSearch(q); }
  else if (m.a === 'list') showCurrent();
  else if (m.a === 'follow') showFollowed();
  else if (m.a === 'page') { var p = Math.floor(+m.p); if (p >= 1 && p <= 999 && lists.seriesUrl) showChapters(lists.seriesUrl, p); }
  else if (m.a === 'pick') {
    var i = Math.floor(+m.i), arr = m.kind === 'series' ? lists.series : lists.chapters;
    if (!(i >= 0 && i < arr.length)) return;
    if (m.kind === 'series') showChapters(arr[i], 1);
    else { req++; if (mode === 'full') location.href = arr[i]; else openInFrame(arr[i]); }
  }
}

// ---------- connection (PeerJS) ----------
var peer = null, conns = [], retryT = 0;
function sendTitle() {
  for (var i = 0; i < conns.length; i++) { try { if (conns[i].open) conns[i].send({ a: 'title', title: String(doc().title).slice(0, 200) }); } catch (e) {} }
}
function status() {
  var n = 0; for (var i = 0; i < conns.length; i++) if (conns[i].open) n++;
  if (n) setBadge('รีโมท: เชื่อม iPhone แล้ว ✓');
  else setBadge('รีโมท: รอ iPhone… (เปิดหน้ารีโมทบน iPhone)', true);
}
function start() {
  clearTimeout(retryT);
  if (peer) { try { peer.destroy(); } catch (e) {} }
  peer = new window.Peer('mrw-' + K + '-pad', { debug: 0 });
  peer.on('open', status);
  peer.on('connection', function (c) {
    conns.push(c);
    c.on('open', function () { status(); sendTitle(); });
    c.on('data', onMessage);
    var gone = function () { conns = conns.filter(function (x) { return x !== c; }); status(); };
    c.on('close', gone); c.on('error', gone);
  });
  peer.on('disconnected', function () {   // lost the PeerJS server; open links keep working
    retryT = setTimeout(function () { try { peer.reconnect(); } catch (e) { start(); } }, 1500);
  });
  peer.on('error', function (e) {
    var t = e && e.type;
    if (t === 'unavailable-id') setBadge('รีโมท: รหัสนี้ยังค้างอยู่ รอสักครู่…', true);       // old tab still holding it
    else if (t === 'browser-incompatible') { setBadge('รีโมท: เบราว์เซอร์นี้ไม่รองรับ', true); return; }
    else setBadge('รีโมท: เชื่อมไม่ได้ (' + t + ') กำลังลองใหม่…', true);
    if (t === 'unavailable-id' || t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') {
      clearTimeout(retryT); retryT = setTimeout(start, 3000);
    }
  });
}
window.addEventListener('pagehide', function () { try { peer && peer.destroy(); } catch (e) {} });
document.addEventListener('visibilitychange', function () {
  if (!document.hidden && peer && (peer.destroyed || peer.disconnected)) start();
});

if (window.Peer) start();
else {
  var s = document.createElement('script');
  s.src = PEERJS; s.integrity = PEERJS_SRI; s.crossOrigin = 'anonymous';
  s.onload = start;
  s.onerror = function () { setBadge('รีโมท: โหลดไม่ได้ — เว็บนี้อาจบล็อกสคริปต์จากที่อื่น หรือไม่มีเน็ต', true); };
  document.head.appendChild(s);
}
})();
