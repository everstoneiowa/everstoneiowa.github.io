'use strict';
// Common controls, shared by all five pages.
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const icon = name => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><use href="#i-${name}"></use></svg>`;
const escapeText = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function swipe(element, move) {
  let start;
  element.addEventListener('touchstart', e => {
    start = e.touches.length === 1 ? e.touches[0] : null;
  }, { passive:true });
  element.addEventListener('touchend', e => {
    if (!start || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - start.clientX;
    const dy = e.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.6)) move(dx < 0 ? 1 : -1);
    start = null;
  }, { passive:true });
}

function arrows(container, move) {
  $('.left',container).addEventListener('click', () => move(-1));
  $('.right',container).addEventListener('click', () => move(1));
  container.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    move(e.key === 'ArrowRight' ? 1 : -1);
  });
}

// Keep category and home filters shareable, including browser Back and Forward.
function filterBar(param, choices, counts, render) {
  const bar = $('.filters');
  function select() {
    const requested = new URL(location.href).searchParams.get(param);
    const current = Object.hasOwn(choices, requested) ? requested : 'all';
    $$('button',bar).forEach(el => el.setAttribute('aria-pressed', String(el.value === current)));
    render(current);
  }
  for (const [key, name] of Object.entries(choices)) {
    const button = document.createElement('button');
    button.value = key;
    button.innerHTML = escapeText(name) + ' <span>' + (counts[key] || 0) + '</span>';
    button.addEventListener('click', () => {
      const url = new URL(location.href);
      if (key === 'all') url.searchParams.delete(param);
      else url.searchParams.set(param,key);
      if (url.href !== location.href) {
        try { history.pushState(null, '', url); }
        catch { location.href = url.href; return; }
      }
      select();
    });
    bar.append(button);
  }
  addEventListener('popstate',select);
  select();
}

const toggle = $('.menu');
function menu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  $('.mast').classList.toggle('expanded',open);
}
toggle.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  menu(open);
  if (open) $('#navigation a').focus({preventScroll:true});
});
$('#navigation').addEventListener('click', () => menu(false));
for (const event of ['click','focusin']) document.addEventListener(event, e => {
  if (!e.target.closest('.mast')) menu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('.mast.expanded')) {menu(false); toggle.focus();}
});
matchMedia('(max-width: 980px)').addEventListener('change', () => menu(false));
$$('dialog').forEach(dialog => {
  $('.close',dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
});

if ($('#expand-steps')) {
  const steps = $$('.phases details');
  const expand = $('#expand-steps');
  const allOpen = () => steps.every(step => step.open);
  steps.forEach(step => step.addEventListener('toggle', () => {
    expand.textContent = allOpen() ? 'Collapse all steps' : 'Expand all steps';
  }));
  expand.addEventListener('click', () => {
    const next = !allOpen();
    steps.forEach(step => step.open = next);
  });
}

if ($('.hero')) {
  const slides = [
    ['exterior-front-sunset.jpg','Exterior at sunset','front'],
    ['kitchen-island.jpg','Open kitchen and island',''],
    ['living-room.jpg','Living room with stone fireplace',''],
    ['exterior-rear-sunset.jpg','Covered deck at sunset','']
  ];
  const hero = $('.hero');
  const media = $('.hero-media');
  let index = 0;
  let current = 0;
  function move(delta) {
    index = (index + delta + slides.length) % slides.length;
    const request = ++current;
    const [src, name, style] = slides[index];
    const img = new Image();
    img.className = 'hero-img ' + style;
    img.alt = name + ' at 1203 NE Meadow Crossing Drive';
    img.onload = () => {
      if (current !== request) return;
      const old = [...media.children];
      media.append(img);
      setTimeout(() => old.forEach(el => el.remove()), reduced.matches ? 0 : 480);
      $('.meter b').textContent = String(index+1).padStart(2,'0');
      $('.meter i').style.width = (100 * (index+1) / slides.length) + '%';
      $('#slide-label').textContent = name + ', photo ' + (index+1) + ' of ' + slides.length;
    };
    img.src = src;
  }
  arrows(hero,move);
  swipe(hero,move);
}

if ($('#tour')) {
  const tour = $('#tour');
  const video = $('video',tour);
  const options = $$('[data-video]',tour);
  function play(button) {
    options.forEach(el => el.setAttribute('aria-pressed',String(el === button)));
    video.poster = button.dataset.poster;
    video.src = button.dataset.video;
    video.play().catch(() => { /* Native controls are available when autoplay is restricted. */ });
  }
  function openTour() {
    if (!tour.open) tour.showModal();
    play(options[0]);
  }
  document.addEventListener('click',e => { if (e.target.closest('[data-tour]')) openTour(); });
  options.forEach(el => el.addEventListener('click',() => play(el)));
  tour.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (location.hash === '#video-tour') history.replaceState(null,'',location.pathname + location.search);
  });
  const checkLink = () => {if (location.hash === '#video-tour') openTour();};
  checkLink();
  addEventListener('hashchange',checkLink);
}

if ($('#inquiry')) {
  const form = $('#inquiry');
  const send = $('button[type=submit]',form);
  const feedback = $('#feedback');
  const fields = ['fname','email'];
  const loaded = Date.now();
  function error(key,message) {
    const field = form.elements[key];
    field.setAttribute('aria-invalid',String(!!message));
    $('#' + key + '-error').textContent = message;
  }
  fields.forEach(key => form.elements[key].addEventListener('input',() => error(key,'')));
  form.addEventListener('input', () => {feedback.textContent='';});
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (send.disabled) return;
    feedback.textContent = '';
    const data = Object.fromEntries([...new FormData(form)].map(([k,v]) => [k,v.trim()]));
    if (data.website) return;
    error('fname', data.fname ? '' : 'Please enter your first name.');
    error('email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) && form.elements.email.validity.valid ? '' : 'Please enter a valid email address.');
    const invalid = $('[aria-invalid=true]',form);
    if (invalid) {invalid.focus(); return;}
    send.disabled = true;
    send.textContent = 'Sending…';
    try {
      // Preserve the three-second spam delay without losing quick legitimate submissions.
      const delay = loaded + 3000 - Date.now();
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      emailjs.init('0VR79h-0rXc02KbzC');
      await emailjs.send('service_rh0spwm','template_ekl9swe',{
        from_name: [data.fname,data.lname].filter(Boolean).join(' '),
        from_email: data.email, phone: data.phone || 'Not provided',
        community: 'Not specified', message: data.message || 'No message provided',
        to_email: 'everstoneiowa@gmail.com'
      });
      form.reset();
      feedback.className = 'success';
      feedback.textContent = 'Message sent. Thank you, ' + data.fname + '! We’ll be in touch soon.';
    } catch {
      feedback.className = 'failure';
      feedback.innerHTML = 'We couldn’t confirm delivery. Please email <a href="mailto:EverStoneIowa@gmail.com">EverStoneIowa@gmail.com</a> or call <a href="tel:+15157711924">515-771-1924</a>.';
    } finally {
      send.textContent = 'Send Message';
      send.disabled = false;
    }
  });
  send.disabled = false;
}
