'use strict';
(() => {
  const homes = EVERSTONE_HOMES;
  const homepage = !!$('#homepage-homes');
  const contact = homepage ? '#contact' : 'index.html#contact';
  const labels = { all:'All Homes', available:'Move-In Ready', 'under-construction':'Under Construction', 'coming-soon':'Coming Soon' };
  const grid = $('#listings');
  const modal = $('#property');
  const esc = escapeText;
  const locationOf = h => [h.lat,h.lng];
  const hasLocation = h => locationOf(h).every(Number.isFinite);
  const price = h => esc(h.price || 'Contact for Pricing');
  const directions = h => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(hasLocation(h) ? locationOf(h).join(',') : h.name + ', ' + h.city);
  function image(h) {
    return h.image ? `<img loading="${homepage ? 'lazy' : 'eager'}" src="${esc(h.image)}" alt="${esc(h.name)}">` : '';
  }
  function specs(h) {
    const stats = [['bed',h.beds,'Beds'],['bath',h.baths,'Baths'],['size',h.sqft,'Sq Ft'],['car',h.garage,'Car Garage']];
    return '<ul class="specs">' + stats.map(([symbol,n,title]) =>
      `<li>${icon(symbol)}<span><b>${esc(n)}</b> ${title}</span></li>`).join('') + '</ul>';
  }
  function zillow(h,style='text-link') {
    return /^https?:\/\//i.test(h.zillowUrl) ? `<a href="${esc(h.zillowUrl)}" class="${style}" target="_blank" rel="noopener noreferrer">View on Zillow</a>` : '';
  }
  function card(h) {
    const index = homes.indexOf(h);
    const title = homepage ? 'h3' : 'h2';
    const tour = h.id === 'deer-creek-lot1' ?
      `<button class="film-tag" type="button" data-tour>${icon('play')} Video Tour</button>` : '';
    return `<article class="listing">
      <div class="house-image">
        <button type="button" class="house-photo" data-detail="${index}" aria-label="View details for ${esc(h.name)}">
          <span class="placeholder" aria-hidden="true">${h.image ? "" : "Photo coming soon"}</span>${image(h)}
          <span class="badge">${esc(labels[h.status] || labels['coming-soon'])}</span>
        </button>
        ${tour}
      </div>
      <div class="details">
        <div class="community">${esc(h.community)}</div>
        <${title}><button type="button" data-detail="${index}">${esc(h.name)}</button></${title}>
        <div class="city">${icon('pin')}${esc(h.city)}</div>
        <div class="price">${price(h)}</div>
        ${specs(h)}
        ${h.note ? '<p class="note">'+esc(h.note)+'</p>' : ''}
        <div class="actions">
          <button class="btn" type="button" data-detail="${index}">View Home</button>
          ${zillow(h) || '<a class="text-link" href="'+contact+'">Contact Us</a>'}
        </div>
      </div>
    </article>`;
  }
  function showDetails(h) {
    $('#home-info').innerHTML = `<div class="detail-photo">${image(h)}
      <span class="badge">${esc(labels[h.status] || labels['coming-soon'])}</span>
      ${h.id === 'deer-creek-lot1' ? '<button type="button" class="film-tag" data-tour>'+icon('play')+' Video Tour</button>' : ''}
      </div>
      <div class="details">
        <div class="community">${esc(h.community)}</div>
        <h2 id="detail-address">${esc(h.name)}</h2>
        <div class="city">${esc(h.city)} · <a href="${directions(h)}" target="_blank" rel="noopener">Get directions</a></div>
        <div class="price">${price(h)}</div>
        ${specs(h)}
        <p class="note">${esc(h.note)}</p>
        <div class="actions"><a class="btn" href="${contact}" data-inquire>Contact Us</a>${zillow(h)}</div>
      </div>`;
    const media = $('.detail-photo',modal);
    const gallery = h.id === 'deer-creek-lot1'
      ? EVERSTONE_GALLERY.filter(p => /^gallery-0(0[1-9]|[12][0-9]|3[0-5])$/.test(p.id))
      : EVERSTONE_GALLERY.filter(p => p.homeId === h.id);
    if (gallery.length > 1) {
      const photo = $('img',media) || media.appendChild(new Image());
      const controls = document.createElement('div');
      controls.className = 'controls property-controls';
      controls.innerHTML = `<button class="round left" type="button" aria-label="Previous home photo">${icon('left')}</button>
        <span aria-live="polite"></span>
        <button class="round right" type="button" aria-label="Next home photo">${icon('right')}</button>`;
      media.append(controls);
      let current = 0;
      const move = step => {
        current = (current + step + gallery.length) % gallery.length;
        photo.src = gallery[current].src;
        photo.alt = gallery[current].caption;
        photo.style.objectFit = gallery[current].height > gallery[current].width ? 'contain' : 'cover';
        $('span',controls).textContent = (current+1) + ' / ' + gallery.length;
      };
      arrows(media,move);
      swipe(media,move);
      move(0);
    }
    modal.showModal();
    modal.scrollTop = 0;
  }
  modal.addEventListener('click',event => {
    if (event.target.closest('[data-inquire]')) modal.close();
  });
  document.addEventListener('click',event => {
    const button = event.target.closest('[data-detail]');
    if (button) showDetails(homes[Number(button.dataset.detail)]);
  });
  document.addEventListener('error',event => {
    if (event.target.matches?.('.house-photo img,.detail-photo img')) {
      const fallback = $('.placeholder',event.target.parentElement);
      if (fallback) fallback.textContent = 'Photo coming soon';
      event.target.remove();
    }
  },true);

  // Initialize only when a buyer reaches the map. Keep directions and the address
  // usable when a network filters the imagery provider or the visitor is offline.
  const section = $('.map-section');
  let listings = [];
  let map, layer, markers;
  let loaded = false, firstTile = false;
  function unavailable() {
    if (firstTile) return;
    $('.map-static').hidden = false;
    $('#map').hidden = true;
    $('.map-desc').textContent = 'Select a home to see its photos and specifications, or open directions to its location.';
    if (map) { map.remove(); map = null; }
  }
  function placeMarkers() {
    if (!map || !listings.length) return;
    markers.clearLayers();
    map.invalidateSize();
    if (listings.length === 1) map.setView(locationOf(listings[0]),15,{animate:false});
    else map.fitBounds(listings.map(locationOf),{padding:[65,45],maxZoom:16,animate:false});
    listings.forEach(h => {
      const pin = L.divIcon({ className:'price-pin', iconSize:[100,40],iconAnchor:[50,45],
        html: `<button type="button" aria-label="View ${esc(h.name)}, ${price(h)}">${h.price ? price(h) : 'Details'}</button>` });
      const marker = L.marker(locationOf(h),{icon:pin,keyboard:false}).addTo(markers);
      $('button', marker.getElement()).addEventListener('click',e => {e.stopPropagation();showDetails(h);});
    });
  }
  function init() {
    if (!window.L) {unavailable();return;}
    map = L.map('map',{scrollWheelZoom:false,dragging:!L.Browser.mobile,attributionControl:true});
    map.attributionControl.setPrefix('<a href="https://leafletjs.com/">Leaflet</a>');
    layer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{
      maxZoom:19,attribution:'Imagery © Esri, Maxar, Earthstar Geographics, GIS User Community'
    });
    markers = L.layerGroup().addTo(map);
    layer.once('tileload',() => {firstTile = true;});
    layer.once('load',() => setTimeout(unavailable,500));
    layer.addTo(map);
    placeMarkers();
    setTimeout(unavailable,10000);
  }
  function loadMap() {
    if (loaded || !listings.length) return;
    loaded = true;
    const script = document.createElement('script');
    script.src = 'leaflet/leaflet.min.js';
    script.onload = init;
    script.onerror = unavailable;
    document.head.append(script);
  }
  const observer = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) loadMap();
  },{rootMargin:'250px'});
  function updateMap(active) {
    listings = active.filter(hasLocation);
    section.hidden = !listings.length;
    if (!listings.length) return;
    $('.places').innerHTML = listings.map(h => `<div class="place">
      <button type="button" data-detail="${homes.indexOf(h)}">${esc(h.name)}</button>
      <div>${esc(h.city)} · ${price(h)}</div>
      <a class="text-link" href="${directions(h)}" target="_blank" rel="noopener">${icon('pin')}Get Directions</a>
    </div>`).join('');
    if (map) placeMarkers();
    else if (!loaded) observer.observe(section);
  }
  function render(status) {
    const active = homes.filter(h => homepage ? h.status !== 'coming-soon' : status === 'all' || status === h.status);
    if (!homepage) {
      $('#home-count').textContent = 'Showing ' + active.length + (active.length === 1 ? ' home' : ' homes');
      $('.directory .section-head .text-link').hidden = !active.some(hasLocation);
    }
    grid.innerHTML = active.length ? active.map(card).join('') : `
      <div class="empty">
        <h3>${homepage ? 'Homes Coming Soon' : 'No homes in this category yet'}</h3>
        <p>We’re actively building and will list new homes as they become available.</p>
        <a class="btn" href="${contact}">Get Notified</a>
      </div>`;
    updateMap(active);
  }
  if (homepage) render('all');
  else {
    const counts = {all:homes.length};
    homes.forEach(h => counts[h.status] = (counts[h.status]||0)+1);
    filterBar('status', labels, counts, render);
  }
})();
