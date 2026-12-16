// Ad players: a cover that previews silently under the pointer and plays with sound on click, one ad at a time.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); // read each time, so a changed setting works without a refresh
  const canPreview = matchMedia('(hover: hover) and (pointer: fine)').matches && !navigator.connection?.saveData;
  const players = [...document.querySelectorAll('.screen video')].map((v) => {
    const screen = v.closest('.screen'), btn = screen.querySelector('.play');
    const p = { v, mode: 'cover' }; // cover, preview or watch
    let wait;

    p.cover = () => {
      const focused = document.activeElement === v;
      p.mode = 'cover';
      v.pause();
      v.controls = v.loop = false;
      btn.hidden = false;
      screen.classList.add('is-cover');
      if (focused) btn.focus({ preventScroll: true });
    };
    p.preview = () => {
      if (p.mode !== 'cover' || players.some((o) => o.mode === 'watch' && !o.v.paused)) return;
      p.mode = 'preview';
      v.muted = v.loop = true;
      v.currentTime = +v.dataset.preview || 0;
      v.play().then(() => p.mode === 'preview' && screen.classList.remove('is-cover')).catch(() => p.mode === 'preview' && p.cover());
    };
    p.watch = () => {
      p.mode = 'watch';
      v.muted = v.loop = false;
      v.currentTime = 0;
      v.controls = btn.hidden = true;
      screen.classList.remove('is-cover');
      v.play().catch(() => {});
      v.focus({ preventScroll: true });
    };

    screen.style.backgroundImage = `url("${v.poster}")`; // the same cover, behind the video, to fade back to
    p.cover();
    // The whole cover starts the ad, not only the round button
    screen.addEventListener('click', () => { clearTimeout(wait); if (p.mode !== 'watch') p.watch(); });
    v.addEventListener('play', () => { if (p.mode === 'watch') players.forEach((o) => o !== p && (o.mode === 'preview' ? o.cover() : o.v.pause())); });
    v.addEventListener('ended', () => { if (document.fullscreenElement !== v) p.cover(); });
    if (canPreview) {
      screen.addEventListener('pointerenter', () => { if (!calm.matches) wait = setTimeout(p.preview, 140); });
      screen.addEventListener('pointerleave', () => { clearTimeout(wait); if (p.mode === 'preview') p.cover(); });
    }
    return p;
  });

  // Plays an animation when the visitor reaches its part of the page, and gets it ready again once that part is off the screen
  const onArrival = (el, play, reset) => {
    new IntersectionObserver((list) => {
      const { boundingClientRect: box, intersectionRect: seen, rootBounds: view } = list.at(-1);
      // Most of it has to be above the lower quarter of the window. Coming back up from below, a third is enough.
      if (seen.height >= Math.min(box.height, view.height) * (box.top < 0 ? 0.35 : 0.6)) play();
    }, { rootMargin: '0px 0px -25% 0px', threshold: Array.from({ length: 21 }, (_, i) => i / 20) }).observe(el);
    new IntersectionObserver((list) => { if (!list.at(-1).isIntersecting) reset(); }).observe(el);
  };

  // The headline types itself (index.html sets up the letters)
  const title = document.querySelector('.hero h1');
  onArrival(title, () => title.classList.remove('is-held'), () => {
    title.classList.remove('is-typing');
    title.getBoundingClientRect(); // so the next line starts it from the first letter
    title.classList.add('is-typing', 'is-held');
  });

  // The three cards wait as one deck and slide apart
  const path = document.querySelector('.path');
  const stack = () => path.classList.toggle('is-deck', !calm.matches);
  stack();
  onArrival(path, () => path.classList.remove('is-deck'), stack);

  // The reviews run by themselves as a scrolling banner, for everyone (the owner's choice). The button stops them.
  const talk = document.querySelector('.talk'), row = talk.firstElementChild, toggle = document.querySelector('.toggle');
  const reviews = [...row.children];
  const loop = () => {
    const ends = [reviews[0], reviews.at(-1)].map((r) => r.getBoundingClientRect());
    const run = ends[1].right - ends[0].left + parseFloat(getComputedStyle(row).columnGap);
    while (row.children.length < reviews.length * (3 + Math.ceil(innerWidth / run))) reviews.forEach((r) => { const copy = r.cloneNode(true); copy.setAttribute('aria-hidden', 'true'); row.append(copy); });
    row.style.setProperty('--run', `${run}px`);
    row.style.setProperty('--time', `${run / 60}s`); // 60 pixels a second
  };
  const move = (on) => {
    if (on && !talk.classList.contains('is-running')) { talk.scrollLeft = 0; loop(); talk.classList.add('is-running'); addEventListener('resize', loop); }
    talk.classList.toggle('is-moving', on);
    toggle.classList.toggle('is-paused', !on);
    toggle.setAttribute('aria-label', on ? 'Pause the reviews' : 'Play the reviews');
  };
  toggle.hidden = false;
  toggle.addEventListener('click', () => move(!talk.classList.contains('is-moving')));
  move(true);
  new IntersectionObserver((list) => talk.classList.toggle('is-away', !list.at(-1).isIntersecting)).observe(talk); // they wait while nobody can see them

  // One background runs behind the whole page. Each part of the page has its own colours, laid over the
  // last ones as it scrolls in, so there is never an edge between sections.
  const sky = document.querySelector('.sky'), scrub = document.querySelector('.scrub');
  const parts = [['.hero', 'night'], ['.reel', 'cobalt'], ['.reel--mixed', 'teal'], ['.services', 'green'], ['.words', 'amber'], ['.about', 'ember'], ['.contact', 'night']]
    .map(([part, colours], i) => {
      const layer = i ? sky.appendChild(document.createElement('div')) : sky.firstElementChild;
      layer.className = `sky__${colours}`;
      return { part: document.querySelector(part), layer };
    });
  let stops = [], due = 0;
  const paint = () => {
    due = 0;
    scrub.style.transform = `scaleX(${Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))})`;
    const y = scrollY + innerHeight / 2;
    const shown = stops.map((stop, i) => {
      const k = i ? Math.min(1, Math.max(0, (y - stops[i - 1]) / (stop - stops[i - 1]))) : 1;
      return k * k * (3 - 2 * k);
    });
    parts.forEach(({ layer }, i) => {
      layer.style.opacity = shown[i];
      layer.style.visibility = shown[i] === 0 || shown[i + 1] === 1 ? 'hidden' : 'visible'; // nothing to draw
    });
  };
  const measure = () => {
    stops = parts.map(({ part }) => { const r = part.getBoundingClientRect(); return r.top + scrollY + Math.min(r.height, innerHeight) / 2; });
    paint();
  };
  addEventListener('scroll', () => { due ||= requestAnimationFrame(paint); }, { passive: true });
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);

  // The contact form opens the visitor's own email app with the message filled in. This page has no server to send from.
  const form = document.querySelector('.contact__form'), fields = [...form.querySelectorAll('input, textarea')];
  const check = (f) => {
    const ok = f.value.trim() !== '' && f.validity.valid, error = f.parentElement.querySelector('.field__error');
    if (ok) f.removeAttribute('aria-invalid'); else f.setAttribute('aria-invalid', 'true');
    error.textContent = ok ? '' : error.dataset.missing;
    return ok;
  };
  fields.forEach((f) => f.addEventListener('input', () => f.hasAttribute('aria-invalid') && check(f)));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const wrong = fields.filter((f) => !check(f));
    if (wrong.length) { wrong[0].focus(); return; }
    const [name, email, message] = fields.map((f) => f.value.trim());
    form.querySelector('.contact__help').textContent = 'Your email app should open now. If it doesn’t, write to em.casildo@gmail.com.';
    location.href = `mailto:em.casildo@gmail.com?subject=${encodeURIComponent(`Message from ${name}`)}&body=${encodeURIComponent(`${message}\n\n${name}\n${email}`.replace(/\r?\n/g, '\r\n'))}`;
  });
})();
