/* hud-lightbox.js — gallery modal for article images (blog + wiki).
 * Click any content image -> fullscreen modal: prev/next across the images
 * of that article, zoom buttons/wheel/double-click, drag-pan when zoomed,
 * download link to the original file. Keyboard: Esc, arrows, +/-, 0.
 * Scoped to article.content-item; listing cards (.blog-row), teasers and
 * explicitly opted-out images (.no-lightbox) are ignored.
 * 2026-11-28 (Niklas): "on click they should open a gallery fullscreen modal". */
(() => {
  const T = (document.documentElement.lang || '').startsWith('de')
    ? { close: 'Schließen', prev: 'Vorheriges Bild', next: 'Nächstes Bild', zin: 'Vergrößern', zout: 'Verkleinern', zreset: 'Zoom zurücksetzen', dl: 'Herunterladen', open: 'Bild vergrößern', pos: v => `Bild ${v}` }
    : { close: 'Close', prev: 'Previous image', next: 'Next image', zin: 'Zoom in', zout: 'Zoom out', zreset: 'Reset zoom', dl: 'Download', open: 'Open image', pos: v => `Image ${v}` };

  const MIN = 96; // skip icons/avatars: rendered or attribute width under this
  let lb = null, img, cap, count, dl, items = [], idx = 0;
  let scale = 1, tx = 0, ty = 0, dragging = false, sx = 0, sy = 0, opener = null;

  const articleOf = node => node.closest('article.content-item');
  const excluded = i => i.closest('.blog-row,.hud-teaser,.blog-list,.no-lightbox') ||
    (parseInt(i.getAttribute('width'), 10) || i.getBoundingClientRect().width) < MIN;
  const galleryFor = node => [...articleOf(node).querySelectorAll('img')]
    .filter(i => i.getAttribute('src') && !excluded(i));

  function ensure() {
    if (lb) return;
    lb = document.createElement('div');
    lb.className = 'hud-lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.hidden = true;
    lb.innerHTML =
      '<button class="lb-btn lb-close" aria-label="' + T.close + '">✕</button>' +
      '<button class="lb-btn lb-prev" aria-label="' + T.prev + '">‹</button>' +
      '<button class="lb-btn lb-next" aria-label="' + T.next + '">›</button>' +
      '<div class="lb-stage"><div class="lb-zwrap"><img alt=""></div></div>' +
      '<div class="lb-bar"><span class="lb-cap"></span><span class="lb-count"></span>' +
      '<span class="lb-tools">' +
      '<button class="lb-btn" data-z="out" aria-label="' + T.zout + '">−</button>' +
      '<button class="lb-btn lb-zreset" data-z="reset" aria-label="' + T.zreset + '">1:1</button>' +
      '<button class="lb-btn" data-z="in" aria-label="' + T.zin + '">+</button>' +
      '<a class="lb-btn lb-dl" download aria-label="' + T.dl + '">⬇</a>' +
      '</span></div>';
    document.body.appendChild(lb);
    img = lb.querySelector('.lb-zwrap img');
    cap = lb.querySelector('.lb-cap');
    count = lb.querySelector('.lb-count');
    dl = lb.querySelector('.lb-dl');
    const zwrap = lb.querySelector('.lb-zwrap');

    lb.addEventListener('click', e => {
      if (e.target === lb || e.target.classList.contains('lb-stage')) return close();
      const b = e.target.closest('[data-z]');
      if (b) return zoom(b.dataset.z === 'in' ? scale * 1.4 : b.dataset.z === 'out' ? scale / 1.4 : 1);
    });
    lb.querySelector('.lb-close').addEventListener('click', close);
    lb.querySelector('.lb-prev').addEventListener('click', () => go(-1));
    lb.querySelector('.lb-next').addEventListener('click', () => go(1));
    lb.querySelector('.lb-stage').addEventListener('dblclick', () => zoom(scale > 1 ? 1 : 2.5));
    lb.querySelector('.lb-stage').addEventListener('wheel', e => {
      e.preventDefault();
      zoom(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
    }, { passive: false });
    zwrap.addEventListener('pointerdown', e => {
      if (scale <= 1) return;
      dragging = true; sx = e.clientX - tx; sy = e.clientY - ty;
      zwrap.setPointerCapture(e.pointerId);
    });
    zwrap.addEventListener('pointermove', e => {
      if (!dragging) return;
      tx = e.clientX - sx; ty = e.clientY - sy; apply();
    });
    zwrap.addEventListener('pointerup', () => { dragging = false; });
    document.addEventListener('keydown', e => {
      if (!lb || lb.hidden) return;
      if (e.key === 'Escape') return close();
      if (e.key === 'ArrowRight') return go(1);
      if (e.key === 'ArrowLeft') return go(-1);
      if (e.key === '+' || e.key === '=') return zoom(scale * 1.4);
      if (e.key === '-' || e.key === '_') return zoom(scale / 1.4);
      if (e.key === '0') return zoom(1);
    });
  }

  function apply() {
    scale = Math.min(6, Math.max(1, scale));
    if (scale === 1) { tx = 0; ty = 0; }
    img.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
  }
  const zoom = s => { scale = s; apply(); };

  function show(i) {
    idx = (i + items.length) % items.length;
    const src = items[idx].getAttribute('src');
    img.src = src;
    img.alt = items[idx].alt || '';
    cap.textContent = items[idx].alt || '';
    count.textContent = (idx + 1) + ' / ' + items.length;
    dl.href = src;
    dl.setAttribute('download', src.split('/').pop().split('?')[0]);
    lb.querySelector('.lb-prev').hidden = lb.querySelector('.lb-next').hidden = items.length < 2;
    zoom(1);
  }
  const go = d => show(idx + d);

  function open(node) {
    ensure();
    items = galleryFor(node);
    opener = node;
    show(items.indexOf(node));
    lb.hidden = false;
    document.body.classList.add('lb-open');
    lb.querySelector('.lb-close').focus();
  }
  function close() {
    lb.hidden = true;
    document.body.classList.remove('lb-open');
    if (opener) opener.focus();
  }

  document.addEventListener('click', e => {
    const im = e.target.closest('img');
    if (im && articleOf(im) && !excluded(im)) open(im);
  });
  // keyboard access: make gallery images focusable/activatable
  const ready = () => document.querySelectorAll('article.content-item img')
    .forEach(im => {
      if (excluded(im)) return;
      im.setAttribute('tabindex', '0');
      // NO role="button": Pico styles [role=button] with its accent border,
      // background AND padding - which painted a 12-16px green frame around
      // every gallery image (Niklas's "large green border", 2026-11-28).
      // tabindex + aria-label + the Enter/Space handler below are enough.
      im.setAttribute('aria-label', T.open);
      im.classList.add('lb-ready');
      // bracket frame host (CSS draws the corner brackets on hover/focus)
      if (!im.parentElement.classList.contains('hud-frame')) {
        const s = document.createElement('span');
        s.className = 'hud-frame';
        im.parentNode.insertBefore(s, im);
        s.appendChild(im);
      }
    });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('article.content-item img.lb-ready')) {
      e.preventDefault();
      open(e.target);
    }
  });
  document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded', ready)
    : ready();
})();
