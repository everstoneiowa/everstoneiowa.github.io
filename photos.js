'use strict';
(() => {
  const photos = EVERSTONE_GALLERY;
  const names = {all:'All Photos',exterior:'Exterior',interior:'Interior',construction:'Construction',community:'Community',detail:'Details'};
  const grid = $('#gallery-grid');
  const rail = grid.classList.contains('rail');
  const dialog = $('#photos');
  const image = $('.zoom',dialog);
  const esc = escapeText;
  let items = [], position = 0;
  function show(step) {
    position = (position + step + items.length) % items.length;
    const photo = items[position];
    image.alt = photo.caption;
    image.src = photo.src;
    $('.caption strong', dialog).textContent = photo.caption;
    $('.caption div', dialog).textContent = [photo.community,names[photo.category]].filter(Boolean).join(' · ');
    $('.position', dialog).textContent = (position+1)+' / '+items.length;
    if (!dialog.open) dialog.showModal();
  }
  arrows(dialog,show);
  swipe(image,show);
  grid.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (button) { position = Number(button.value);show(0); }
  });
  function render(selected) {
    items = selected;
    $('#gallery-count').textContent = rail ? 'Showing '+items.length+' of '+photos.length+' photos' :
      'Showing '+items.length+(items.length===1 ? ' photo' : ' photos');
    grid.innerHTML = items.map((p,i) => `
      <button class="tile" type="button" value="${i}" aria-label="Open photo of ${esc(p.caption)}">
        <img loading="lazy" decoding="async" src="${esc(p.src)}" width="${Number(p.width)||1600}" height="${Number(p.height)||1067}" alt="${esc(p.caption)}">
        <span>${esc(p.caption)}${icon('expand')}</span>
      </button>`).join('') || '<p class="empty">No photos in this category yet.</p>';
  }
  if (rail) {
    // Rotate a portion of the nine homepage photos every 30 days, without tracking visitors.
    const cycle = Math.floor(Date.now()/2592000000);
    const featured = photos.filter(p => p.featured);
    const others = photos.filter(p => !p.featured);
    const rotate = (list,offset) => list.length ? list.slice(offset%list.length).concat(list.slice(0,offset%list.length)) : [];
    const pick = rotate(featured,cycle*3);
    render([...pick.slice(0,6),...rotate(others,cycle*3),...pick.slice(6)].slice(0,9));
    const bar = $('.rail-foot');
    function sync() {
      $('.left',bar).disabled = grid.scrollLeft <= 1;
      $('.right',bar).disabled = grid.scrollLeft >= grid.scrollWidth - grid.clientWidth - 1;
    }
    function move(direction) {
      grid.scrollBy({left:direction*(grid.clientWidth + parseFloat(getComputedStyle(grid).columnGap)),behavior:reduced.matches?'instant':'smooth'});
    }
    arrows(bar,move);
    grid.addEventListener('scroll',sync,{passive:true});
    new ResizeObserver(sync).observe(grid);
    sync();
  } else {
    const counts = {all:photos.length};
    photos.forEach(p => counts[p.category] = (counts[p.category]||0)+1);
    filterBar('category',names,counts,current => render(photos.filter(p => current==='all' || current === p.category)));
  }
})();
