'use strict';
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const text = value => typeof value === 'string' ? value : '';
  const array = value => Array.isArray(value) ? value : [];
  const base = new URL('./', document.baseURI);
  const escape = value => text(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // CMS image paths are relative to the repository, even on GitHub project Pages.
  function imageURL(value) {
    const path = text(value).trim().replace(/^\/+/, '');
    if (!/^img\//i.test(path) || !/\.(jpe?g|png|webp|gif|avif)$/i.test(path)) return '';
    try {
      const url = new URL(path, base);
      if (!url.href.startsWith(new URL('img/',base).href)) return '';
      if (url.search || url.hash) return '';
      return url.href;
    } catch { return ''; }
  }
  function httpURL(value) {
    try {
      const url = new URL(text(value).trim());
      return ['https:','http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }
  function youtubeURL(value) {
    const href = httpURL(value);
    if (!href) return null;
    const url = new URL(href);
    const host = url.hostname.toLowerCase();
    let id = '';
    if (host === 'youtu.be') id = url.pathname.split('/')[1];
    else if (['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else if (/^\/(embed|shorts|live)\//.test(url.pathname)) id = url.pathname.split('/')[2];
    }
    if (!/^[\w-]{11}$/.test(id || '')) return null;
    return {href: `https://www.youtube.com/watch?v=${id}`, thumb: `https://img.youtube.com/vi/${id}/hqdefault.jpg`};
  }
  function setText(el, value) { if (el) el.textContent = text(value); }
  function fillBindings(data) {
    const read = key => key.split('.').reduce((obj, part) => obj?.[part], data);
    $$('[data-text]').forEach(el => { const val = read(el.dataset.text); if (typeof val === 'string') setText(el,val); });
    $$('[data-link]').forEach(el => {
      const href = httpURL(read(el.dataset.link));
      el.hidden = !href;
      if (href) el.href = href; else el.removeAttribute('href');
    });
    const general = data.general || {}, footer = data.footer || {};
    document.title = general.name || document.title;
    $('[data-home-aria]').setAttribute('aria-label', `${general.name || document.title} ${general.nav_home || 'Home'}`);
    const hero = $('[data-hero]');
    const desktop = imageURL(general.hero_desktop), mobile = imageURL(general.hero_mobile);
    for (const [key,url] of [['desktop',desktop || mobile],['mobile',mobile || desktop]]) {
      if (url) hero.style.setProperty(`--hero-${key}`, `url(${JSON.stringify(url)})`);
    }
    if (general.hero_alt) hero.setAttribute('aria-description', general.hero_alt);
    const email = text(footer.email).trim();
    $$('[data-email]').forEach(el => {
      const valid = /^[^\s@?&#<>]+@[^\s@?&#<>]+\.[^\s@?&#<>]+$/.test(email);
      el.hidden = !valid;
      if (valid) el.href = `mailto:${email}`; else el.removeAttribute('href');
    });
    const emailIcon = $('.footer-social-links [data-email]');
    emailIcon.setAttribute('aria-label', `${footer.email_label || 'Email'} ${general.name || document.title}`);
    const legal = $$('.footer-legal-links a');
    $('.footer-legal-separator').hidden = !legal.every(a => !a.hidden);
    $('.footer-legal-links').hidden = legal.every(a => a.hidden);
  }
  function renderAbout(data) {
    const container = $('#musicians-list');
    container.replaceChildren();
    for (const person of array(data.musicians)) {
      if (!person || typeof person !== 'object') continue;
      const card = $('#musician-template').content.cloneNode(true);
      const img = $('img',card), src = imageURL(person.image);
      if (src) { img.src = src; img.alt = text(person.image_alt) || text(person.name); img.loading = 'lazy'; }
      else img.remove();
      setText($('h3',card),person.name); setText($('p',card),person.role);
      const paragraph = $('[data-biography]',card);
      for (const body of array(person.biography)) {
        if (!text(body)) continue;
        const p = paragraph.cloneNode(); p.removeAttribute('data-biography'); p.style.whiteSpace = 'pre-line'; setText(p,body); paragraph.before(p);
      }
      paragraph.remove(); container.append(card);
    }
  }
  function renderJourney(data) {
    $('#journey-timeline').hidden = data.show_timeline === false;
    const container = $('#journey-list'); container.replaceChildren();
    array(data.milestones).forEach((item,index) => {
      if (!item || typeof item !== 'object') return;
      const row = $(`#journey-template-${index % 2}`).content.cloneNode(true);
      setText($('h4',row),item.title); setText($('p',row),item.description); $('p',row).style.whiteSpace = 'pre-line'; container.append(row);
    });
  }
  function parseDate(value) {
    const str = text(value).trim();
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    let y,m,d;
    if (iso) [,y,m,d] = iso.map(Number);
    else {
      const old = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(str);
      if (!old) return null;
      const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
      d = Number(old[1]); m = months.indexOf(old[2].slice(0,3).toLowerCase())+1; y = Number(old[3]);
    }
    const date = new Date(y,m-1,d);
    return date.getFullYear() === y && date.getMonth() === m-1 && date.getDate() === d ? date : null;
  }
  function readFirst(obj,keys) { return keys.map(k=>text(obj[k]).trim()).find(Boolean) || ''; }
  function initPerformances(data) {
    const today = new Date(); today.setHours(0,0,0,0);
    const list = array(data.performances).filter(p => p && typeof p === 'object').map(p => ({...p, parsed: parseDate(p.date)}));
    const upcoming = list.filter(p=>!p.parsed || p.parsed>=today).sort((a,b)=>(a.parsed?.getTime() ?? Infinity)-(b.parsed?.getTime() ?? Infinity));
    const past = list.filter(p=>p.parsed && p.parsed<today).sort((a,b)=>b.parsed-a.parsed);
    const container = $('#events-list');
    const meta = (icon, value) => value ? `<div class="event-meta-line"><span class="material-symbols-outlined" aria-hidden="true">${icon}</span><span>${escape(value)}</span></div>` : '';
    function render(isPast) {
      const items = isPast ? past : upcoming;
      container.replaceChildren();
      if (!items.length) { const empty=document.createElement('div'); empty.className='event-empty-state'; setText(empty,data.empty); container.append(empty); return; }
      for (const p of items) {
        const el=document.createElement('article'); el.className=`event-item-1${isPast ? ' event-past' : ''}`;
        const src=imageURL(readFirst(p,['image','imageUrl','photo','cover','thumbnail','poster']));
        const title=text(p.title)||text(data.untitled), link=httpURL(p.link);
        const location=[readFirst(p,['location','venue','place','address']),readFirst(p,['city','town']),text(p.country)].filter(Boolean);
        const dateLabel=p.parsed ? p.parsed.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'long',year:'numeric'}) : (text(p.date_text) || text(p.date));
        const dateTime=[dateLabel,text(p.time)].filter(Boolean).join(' · ');
        const description=readFirst(p,['description','subtitle','excerpt']);
        el.innerHTML=`<div class="event-media-1">${src?`<img src="${escape(src)}" alt="${escape(title)}" loading="lazy">`:`<div class="event-media-fallback">${escape(data.image_fallback)}</div>`}</div>
          <div class="event-content-1"><div><div class="event-topline"><span class="event-chip">${escape(isPast?data.archive_label:data.upcoming_chip)}</span></div>
          <h3 class="event-title-1">${escape(title)}</h3><div class="event-meta-1 mt-4">${meta('calendar_month',dateTime)}${meta('location_on',[...new Set(location)].join(', '))}${meta('music_note',text(p.program))}</div>
          ${description?`<p class="event-description">${escape(description)}</p>`:''}</div><div class="event-actions">${isPast?`<span class="event-status">${escape(data.past_status)}</span>`:link?`<a href="${escape(link)}" target="_blank" rel="noopener noreferrer" class="btn-ticket-1">${escape(data.tickets_button)}</a>`:`<span class="btn-ticket-1 btn-disabled">${escape(data.no_link_button)}</span>`}</div></div>`;
        container.append(el);
      }
    }
    $$('input[name="event_toggle"]').forEach(r=>r.addEventListener('change',()=>render(r.value==='past')));
    render($('input[name="event_toggle"]:checked')?.value==='past');
  }
  function initGallery(data) {
    const grid=$('#gallery-grid'), lightbox=$('#gallery-lightbox'), img=$('#gallery-lightbox-image'), close=$('#gallery-lightbox-close'), prev=$('#gallery-lightbox-prev'), next=$('#gallery-lightbox-next');
    const photos=array(data.photos).map(imageURL).filter(Boolean);
    const videos=array(data.videos).map(youtubeURL).filter(Boolean);
    let index=-1, lastFocus=null;
    function open(i) {
      if (!photos.length) return;
      if (index===-1) lastFocus=document.activeElement;
      index=(i+photos.length)%photos.length; img.src=photos[index];
      lightbox.classList.remove('hidden'); lightbox.classList.add('flex'); document.body.style.overflow='hidden';
      prev.hidden=next.hidden=photos.length<2; close.focus();
    }
    function hide() { lightbox.classList.add('hidden'); lightbox.classList.remove('flex'); img.removeAttribute('src'); index=-1; document.body.style.overflow=''; lastFocus?.focus(); }
    function tile(src,type) {
      const el=document.createElement(type==='photo'?'button':'a');
      el.className='group relative bg-cover bg-center flex flex-col gap-3 rounded-lg justify-end p-4 aspect-[3/4] overflow-hidden cursor-pointer';
      el.style.backgroundImage=`url(${JSON.stringify(src)})`;
      const overlay=document.createElement('span'); overlay.className='absolute inset-0 bg-black/30 group-hover:bg-black/50 transition-colors'; el.append(overlay); return el;
    }
    function render(filter) {
      grid.replaceChildren();
      if(filter!=='Videos') photos.forEach((src,i)=>{const el=tile(src,'photo'); el.type='button'; el.setAttribute('aria-label',`Open photo ${i+1}`); el.addEventListener('click',()=>open(i)); grid.append(el);});
      if(filter!=='Photos') videos.forEach((v,i)=>{const el=tile(v.thumb,'video'); el.href=v.href; el.target='_blank'; el.rel='noopener noreferrer'; el.setAttribute('aria-label',`Watch video ${i+1} on YouTube`); const icon=document.createElement('span'); icon.className='absolute inset-0 flex items-center justify-center text-white text-6xl opacity-80 group-hover:opacity-100 transition-opacity z-10'; icon.textContent='▶'; el.append(icon); grid.append(el);});
      if(!grid.children.length){const p=document.createElement('p'); p.className='text-gray-500'; setText(p,data.empty); grid.append(p);}
    }
    $$('input[name="media-filter"]').forEach(r=>r.addEventListener('change',()=>render(r.value)));
    close.addEventListener('click',hide); prev.addEventListener('click',()=>open(index-1)); next.addEventListener('click',()=>open(index+1));
    lightbox.addEventListener('click',e=>{if(e.target===lightbox)hide();});
    document.addEventListener('keydown',e=>{if(index<0)return; if(e.key==='Escape')hide(); if(e.key==='ArrowLeft')open(index-1); if(e.key==='ArrowRight')open(index+1); if(e.key==='Tab'){const controls=[close,prev,next].filter(el=>!el.hidden); const current=controls.indexOf(document.activeElement); e.preventDefault(); controls[(current+(e.shiftKey?-1:1)+controls.length)%controls.length].focus();}});
    render($('input[name="media-filter"]:checked')?.value||'All');
  }
  async function start() {
    initNavigation();
    const sections=['general','about','performances','journey','gallery','footer'];
    const results=await Promise.allSettled(sections.map(async name=>{const res=await fetch(new URL(`data/${name}.json`,base),{cache:'no-cache'}); if(!res.ok)throw Error(`${name}: ${res.status}`); return res.json();}));
    const data={}; results.forEach((result,i)=>{if(result.status==='fulfilled' && result.value && typeof result.value==='object') data[sections[i]]=result.value; else {console.error('Content load error',sections[i],result); $('#site-error').hidden=false;}});
    fillBindings(data);
    if(data.about)renderAbout(data.about);
    if(data.journey)renderJourney(data.journey);
    if(data.performances)initPerformances(data.performances);
    if(data.gallery)initGallery(data.gallery);
  }
  start().catch(err=>{console.error(err); $('#site-error').hidden=false;});
})();
