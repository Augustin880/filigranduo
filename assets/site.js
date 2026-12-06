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
        if (src) el.classList.add('has-image');
        const day = p.parsed ? String(p.parsed.getDate()).padStart(2,'0') : '';
        const month = p.parsed ? p.parsed.toLocaleDateString('en-GB',{month:'short'}) : '';
        const year = p.parsed ? String(p.parsed.getFullYear()) : '';
        const dateBlock = p.parsed ? `<time class="event-date" datetime="${escape(p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date) ? p.date : `${year}-${String(p.parsed.getMonth()+1).padStart(2,'0')}-${day}`)}" aria-label="${escape(dateLabel)}"><span class="event-day" aria-hidden="true">${day}</span><span class="event-month" aria-hidden="true">${escape(month)}</span><span class="event-year" aria-hidden="true">${year}</span></time>` : `<div class="event-date"><span class="event-date-fallback">${escape(dateLabel)}</span></div>`;
        el.innerHTML=`${dateBlock}<div class="event-content-1"><h3 class="event-title-1">${escape(title)}</h3><div class="event-meta-1">${meta('calendar_month',dateTime)}${meta('location_on',[...new Set(location)].join(', '))}${meta('music_note',text(p.program))}</div>
          ${description?`<p class="event-description">${escape(description)}</p>`:''}<div class="event-actions">${isPast?`<span class="event-status">${escape(data.past_status)}</span>`:link?`<a href="${escape(link)}" target="_blank" rel="noopener noreferrer" class="btn-ticket-1">${escape(data.tickets_button)} <span class="ticket-arrow" aria-hidden="true">↗</span></a>`:`<span class="event-status">${escape(data.no_link_button)}</span>`}</div></div>${src?`<a class="event-media-1" href="${escape(src)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(title)} — full-size poster (opens in a new tab)"><img src="${escape(src)}" alt="${escape(title)}" loading="lazy"></a>`:''}`;
        container.append(el);
        revealElement(el);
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
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add('reveal-in');
      revealObserver.unobserve(entry.target);
    }
  }, {threshold: 0.12}) : null;
  function revealElement(el) {
    if (!motion.matches && el && revealObserver) revealObserver.observe(el);
  }
  function initMotion() {
    $$('#about [data-text="about.intro"], #musicians-list > div, #performances h2, #journey h2, #journey-list > div, #gallery h2').forEach(revealElement);
    const middle = $('.filigran-middle');
    const sides = $$('.side-art', middle);
    const ns = 'http://www.w3.org/2000/svg';
    let art = [], pending = false, previousCount = '';
    // Several variations of fine, string-like curves. Repeat as the CMS content grows.
    function ornament(kind, colour, top) {
      const svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 280 780');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', colour);
      svg.setAttribute('focusable', 'false');
      svg.style.top = `${top}px`;
      svg.dataset.top = top;
      const n = kind === 2 ? 9 : 7;
      for (let i=0; i<n; i++) {
        const x = (i - (n-1)/2)*13;
        let d;
        if (kind === 0) d = `M ${x-10} -30 C ${x+255} 105, ${x-85} 270, ${x+106} 405 S ${x+252} 650, ${x-12} 810`;
        else if (kind === 1) d = `M ${x-110} -10 C ${x+220} 65, ${x+230} 255, ${x+35} 365 S ${x-140} 620, ${x+40} 810`;
        else if (kind === 2) d = `M ${x-90} 12 C ${x+85} 40, ${x+280} 205, ${x+86} 350 S ${x-72} 590, ${x+170} 790`;
        else d = `M ${x+20} -10 C ${x-130} 140, ${x+250} 250, ${x+92} 410 S ${x-140} 690, ${x+60} 810`;
        const path = document.createElementNS(ns,'path');
        path.setAttribute('d', d);
        svg.append(path);
      }
      return svg;
    }
    function rebuildArt() {
      if (window.innerWidth <= 950) return;
      const height = middle.offsetHeight;
      const step = Math.max(260, Math.min(780, sides[0].clientWidth * 2.45));
      const signature = `${Math.ceil(height/step)}:${Math.round(step)}`;
      if (signature === previousCount) return;
      previousCount = signature;
      const colours = ['#a78abd','#c8aa82','#8e7b9f','#ba9e8d'];
      sides.forEach((side, sideIndex) => {
        const fragment = document.createDocumentFragment();
        for (let i=0, top=sideIndex ? step*.48 : 35; top<height+step*.25; i++, top+=step) {
          const kind = (i+sideIndex*2)%4;
          fragment.append(ornament(kind,colours[(i+sideIndex)%colours.length],Math.round(top)));
        }
        side.replaceChildren(fragment);
      });
      art = $$('.side-art svg',middle);
    }
    function update() {
      pending = false;
      if (window.innerWidth <= 950) return;
      rebuildArt();
      if (motion.matches) { art.forEach(el=>el.style.removeProperty('--side-shift')); return; }
      const middleTop = middle.getBoundingClientRect().top;
      const viewportCenter = window.innerHeight/2;
      art.forEach((el,i) => {
        const position = middleTop + Number(el.dataset.top);
        const shift = Math.max(-65,Math.min(65,(viewportCenter-position)*.075));
        el.style.setProperty('--side-shift', `${i%2 ? -shift : shift}px`);
      });
    }
    function schedule() { if (!pending) { pending = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', schedule, {passive:true});
    window.addEventListener('resize', schedule, {passive:true});
    motion.addEventListener?.('change', schedule);
    if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(middle);
    schedule();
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
    initMotion();
  }
  start().catch(err=>{console.error(err); $('#site-error').hidden=false;});
})();
