'use strict';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const on = (selector, event, handler) => $(selector).addEventListener(event, handler);
const changeIcon = (button, icon, label) => {
  button.querySelector('use').setAttribute('href', '#i-' + icon);
  if (label) button.setAttribute('aria-label', label);
};
const icon = name => '<svg aria-hidden="true" class="icon"><use href="#i-' + name + '"/></svg>';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 600px)');

function theme(dark) {
  document.documentElement.toggleAttribute('data-dark',dark);
  changeIcon($('#theme'),dark?'sun':'moon',dark?'Switch to light mode':'Switch to dark mode');
}
try { theme(localStorage.getItem('vibe-theme') === 'dark'); } catch {}
on('#theme','click',() => {
  const dark = !document.documentElement.hasAttribute('data-dark');
  theme(dark);
  try { localStorage.setItem('vibe-theme',dark?'dark':'light'); } catch {}
});

function menu(open) {
  $('#navigation').classList.toggle('open',open);
  $('#menu').setAttribute('aria-expanded',String(open));
  changeIcon($('#menu'),open?'close':'menu',open?'Close navigation':'Open navigation');
}
on('#menu','click',() => menu(!$('#navigation').classList.contains('open')));
document.addEventListener('click', e => {
  if (!e.target.closest('#menu') && $('#navigation').classList.contains('open')) menu(false);
});
const sections = $$('nav a').map(link => [link, $(link.hash)]);
function markSection() {
  const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 3;
  const current = atEnd ? sections.at(-1) : sections.filter(([,section]) => section.getBoundingClientRect().top < innerHeight * .32).at(-1) || sections[0];
  for (const item of sections) {
    if (item === current) item[0].setAttribute('aria-current','location');
    else item[0].removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',markSection,{passive:true});
window.addEventListener('resize',markSection);
markSection();

// Title, accessible description, duration in seconds and native frame rate.
// Preview loops are separate from the full-resolution, uncropped results.
const examples = [
  ["long", "Long-form speech", "Speaker with curly hair in a gray hoodie", 212.36, 25],
  ["warm-light", "Portrait in warm light", "Woman with a loose updo in warm light", 10.0, 25],
  ["city", "City portrait", "Man in a denim jacket on a city street", 4.0, 30],
  ["navy", "Studio address", "Speaker wearing glasses against a navy backdrop", 1.967, 30],
  ["singing", "Singing avatar", "Singer in a suit against a light background", 60.0, 25],
  ["studio", "Expressive speech", "Short-haired speaker against a white background", 3.84, 25],
  ["armchair", "Seated interview", "Speaker in a leather chair", 10.0, 25],
  ["chamber", "Speech in a chamber", "Man in a striped shirt in a legislative chamber", 10.0, 25],
  ["window", "Window-side interview", "Woman seated near a window", 2.0, 30],
  ["green", "Studio interview", "Man against a green backdrop", 10.0, 25],
  ["portico", "Outdoor address", "Woman speaking in front of a white building", 10.0, 25],
  ["black", "Direct-to-camera speech", "Speaker against a black backdrop", 10.0, 25],
  ["gallery", "Chamber interview", "Woman speaking in front of a gallery", 1.833, 30],
  ["interview", "News interview", "Man in a dark suit with a patterned tie", 10.0, 25],
  ["news", "News studio", "Woman in a dimly lit studio", 10.0, 25],
  ["stylized", "Stylized portrait", "Animated Mona Lisa", 10.0, 25],
  ["talking", "Talking portrait", "Dark-haired speaker in a white shirt", 15.067, 30]
];
const timeLabel = t => Math.floor(t/60) + ':' + String(Math.floor(t % 60)).padStart(2,'0');
const strip = $('#strip'), viewer = $('#viewer'), clip = $('#clip');
const count = examples.length;
const half = Math.floor(count/2);
const wrap = n => (n % count + count) % count;
let center = 0, selected = 0, step = 3;
let animate = !reduceMotion.matches && !navigator.connection?.saveData;
let inView = false;
const visible = new Set();
let playingSound = null;
function silence() {
  if (!playingSound) return;
  const {video,audio,description} = playingSound;
  video.muted = true;
  audio.setAttribute('aria-pressed','false');
  changeIcon(audio,'mute','Unmute ' + description);
  playingSound = null;
}
function updateLoops() {
  const active = inView && !document.hidden && !document.querySelector('dialog[open]') && !$('#comparison').classList.contains('large');
  if (!active || !animate || !visible.has(playingSound)) silence();
  for (const item of portraits) {
    const {video, key} = item;
    if (active && animate && visible.has(item)) {
      if (!video.hasAttribute('src')) video.src = 'assets/loop/' + key + '.mp4';
      if (video.paused) video.play().catch(() => {});
    } else if (!video.paused) video.pause();
  }
  changeIcon($('#motion'),animate?'pause':'play',animate?'Pause all previews':'Play all previews');
}
const portraits = examples.map(([key,title,description,seconds],index) => {
  const card = document.createElement('div');
  card.className = 'portrait';
  const video = document.createElement('video');
  video.muted = video.defaultMuted = video.loop = video.playsInline = true;
  video.preload = 'none';
  video.setAttribute('aria-hidden','true');
  const open = document.createElement('button');
  open.className = 'view-clip';
  const length = timeLabel(Math.round(seconds));
  open.innerHTML = '<span class="duration">'+length+'</span>'+icon('expand');
  open.title = title+' · '+length;
  open.setAttribute('aria-label','View full video of ' + description + ' — ' + title + ', ' + length);
  const audio = document.createElement('button');
  audio.className = 'round audio';
  audio.innerHTML = icon('mute');
  audio.setAttribute('aria-pressed','false');
  audio.setAttribute('aria-label','Unmute ' + description);
  const item = {card,video,key,audio,description};
  open.addEventListener('click',() => openClip(index));
  audio.addEventListener('click',() => {
    if (playingSound === item) return silence();
    silence();
    pauseComparison();
    animate = true;
    updateLoops();
    playingSound = item;
    video.muted = false;
    audio.setAttribute('aria-pressed','true');
    changeIcon(audio,'sound','Mute ' + description);
    video.play().catch(() => {
      if (playingSound === item) { silence(); openClip(index); }
    });
  });
  card.append(video,open,audio);
  strip.append(card);
  return item;
});
const cardObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const item = portraits.find(p => p.card === entry.target);
    const shown = entry.isIntersecting && entry.intersectionRatio > .025;
    entry.target.inert = !shown;
    if (shown) visible.add(item);
    else visible.delete(item);
  }
  updateLoops();
},{root:strip,threshold:[0,.025]});
function display(index) {
  center = wrap(index);
  $('#gallery-index').textContent = String(center+1).padStart(2,'0') + ' / ' + count;
  portraits.forEach(({card,video,key},i) => {
    const offset = wrap(i - center + half) - half;
    // Wrapped items are positioned instantly while outside the viewport.
    const old = Number(card.style.getPropertyValue('--offset'));
    card.style.transitionDuration = Math.abs(old - offset) > half ? '0s' : '';
    card.style.setProperty('--offset',offset);
    if (Math.abs(offset) <= (mobile.matches ? 2 : 4) && !video.poster) {
      video.poster = 'assets/loop/' + key + '.jpg';
    }
  });
  $$('#pages button').forEach((dot,i) => {
    if (i === Math.min(Math.round(center/step),Math.floor((count-1)/step))) dot.setAttribute('aria-current','true');
    else dot.removeAttribute('aria-current');
  });
}
function pages() {
  step = mobile.matches ? 1 : 3;
  $('#pages').replaceChildren();
  for (let i = 0; i < count; i += step) {
    const dot = document.createElement('button');
    dot.setAttribute('aria-label','Show ' + examples[i][2]);
    dot.addEventListener('click',() => display(i));
    $('#pages').append(dot);
  }
  display(center);
}
pages();
mobile.addEventListener('change',pages);
requestAnimationFrame(() => strip.classList.add('ready'));
portraits.forEach(p => cardObserver.observe(p.card));
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  updateLoops();
},{threshold:0}).observe(strip);
function turnPage(direction) {
  const total = Math.ceil(count / step);
  const currentPage = Math.min(total-1,Math.round(center / step));
  display(((currentPage + direction + total) % total) * step);
}
on('#previous','click',() => turnPage(-1));
on('#next','click',() => turnPage(1));
on('#motion','click',() => {animate = !animate;updateLoops();});
let drag;
on('#strip','pointerdown',e => {drag = [e.clientX,e.clientY];});
on('#strip','pointercancel',() => {drag = null;});
on('#strip','pointerup',e => {
  if (!drag) return;
  const delta = e.clientX - drag[0];
  if (Math.abs(delta) > 38 && Math.abs(delta) > Math.abs(e.clientY - drag[1])*1.25) {
    display(center - Math.sign(delta));
    // Suppress the synthetic click some touch browsers dispatch after a swipe.
    const cancel = event => {event.stopImmediatePropagation();event.preventDefault();};
    strip.addEventListener('click',cancel,{capture:true,once:true});
    setTimeout(() => strip.removeEventListener('click',cancel,true),240);
  }
  drag = null;
});
on('.showcase','keydown',e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  e.preventDefault();
  display(center + (e.key === 'ArrowLeft' ? -1 : 1));
  if (strip.contains(e.target)) portraits[center].card.querySelector('.view-clip').focus({preventScroll:true});
});

function openClip(i) {
  selected = wrap(i);
  const [key,title] = examples[selected];
  pauseComparison();
  $('#clip-label').textContent = title + ' · ' + timeLabel(Math.round(examples[selected][3]));
  $('#clip-number').textContent = (selected + 1) + ' / ' + count;
  clip.poster = 'assets/clips/' + key + '.jpg';
  clip.src = 'assets/clips/' + key + '.mp4';
  if (!viewer.open) viewer.showModal();
  updateLoops();
  clip.play().catch(() => {});
}
on('#prev-clip','click',() => openClip(selected-1));
on('#next-clip','click',() => openClip(selected+1));
on('#viewer','close',() => {
  clip.pause();
  clip.removeAttribute('src');
  clip.load();
  updateLoops();
});
$$('dialog').forEach(dialog => {
  dialog.querySelector('.dismiss').addEventListener('click',() => dialog.close());
  dialog.addEventListener('click',e => {
    const box = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) dialog.close();
  });
});

on('#diagram','click',() => {
  $('#zoom img').src = $('#diagram img').src;
  $('#zoom img').alt = $('#diagram img').alt;
  $('#zoom').showModal();
  $('#zoom .image-scroll').scrollLeft = 0;
  updateLoops();
});
on('#zoom','close',updateLoops);

function switcher(selector,action) {
  const buttons = $$(selector+' button');
  buttons.forEach((button,i) => button.addEventListener('click',() => {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(button === b)));
    action(i);
  }));
  action(0);
}

// Slides 4–16, with the city portrait first. Each method keeps its native frame rate.
const scenes = ["city", "warm-light", "armchair", "chamber", "green", "navy", "studio", "window", "interview", "portico", "news", "black", "gallery"].map(key => examples.find(row => row[0] === key));
const methods = ['VibeAvatar', 'Reference', 'Wan-S2V', 'Hallo3', 'FantasyTalking', 'FLOAT', 'EchoMimic'];
const panel = $('#comparison'), screens = $('#screens'), seek = $('#seek');
const statusLine = $('.player-status');
let sceneIndex = 0, duration = 0, fps = 25, playhead = 0;
let running = false, resumeAfterSeek = false, frame = 0, epoch = 0;
let detail = -1;

const tiles = methods.map((name,i) => {
  const button = document.createElement('button');
  button.className = 'tile' + (i === 0 ? ' ours' : '');
  button.type = 'button';
  const isReference = name === 'Reference';
  const film = document.createElement(isReference ? 'img' : 'video');
  if (isReference) {
    film.className = 'reference';
    film.alt = 'Input reference portrait';
  } else {
    film.muted = film.defaultMuted = i !== 0;
    film.playsInline = true;
    film.preload = 'none';
    film.setAttribute('aria-label',name);
    film.addEventListener('loadedmetadata',() => {
      if (playhead > 0) setPosition(film,playhead);
    });
  }
  const caption = document.createElement('span');
  caption.className = 'caption';
  if (!i) caption.innerHTML = '<img src="assets/vibe-boy.png" width="21" height="21" alt="">';
  caption.append(name);
  const zoom = document.createElement('span');
  zoom.className = 'magnify';
  zoom.innerHTML = icon('zoom');
  button.append(film,caption,zoom);
  button.addEventListener('click', () => focusMethod(i === detail ? -1 : i));
  screens.append(button);
  return {film,button,zoom,name,isReference};
});
const films = tiles.filter(tile => !tile.isReference).map(tile => tile.film);
const master = films[0];

function focusMethod(i) {
  detail = i;
  screens.classList.toggle('solo',i >= 0);
  tiles.forEach(({button,zoom},n) => {
    const big = n === i;
    button.inert = i >= 0 && !big;
    button.classList.toggle('focused',big);
    const label = big ? 'Show all six methods and the reference' : 'Enlarge '+methods[n];
    button.setAttribute('aria-label',label);
    button.title = label;
    changeIcon(zoom,big?'shrink':'zoom');
  });
}

const thumbs = scenes.map(([key,name,,seconds],i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.title = name;
  b.setAttribute('aria-label','Example '+(i+1)+': '+name);
  b.innerHTML = '<img loading="lazy" src="assets/thumbnails/'+key+'.jpg" alt=""><span>'+timeLabel(Math.round(seconds))+'</span>';
  b.addEventListener('click',() => setScene(i));
  $('#scenes').append(b);
  return b;
});
function setScene(index) {
  const resume = running;
  pauseComparison();
  focusMethod(-1);
  resumeAfterSeek = false;
  sceneIndex = (index + scenes.length) % scenes.length;
  const [key,name,description,seconds,rate] = scenes[sceneIndex];
  fps = rate;
  duration = seconds;
  playhead = 0;
  $('#scene-title').textContent = name;
  $('#scene-index').textContent = (sceneIndex+1) + ' / ' + scenes.length;
  seek.max = duration;
  seek.step = 1 / fps;
  $('#length').textContent = preciseTime(duration);
  updateTime(0);
  tiles.forEach(({film:v,name:method,isReference},i) => {
    if (isReference) {
      v.src = 'assets/reference/' + key + '.png';
      v.alt = 'Reference portrait: ' + description;
      return;
    }
    const path = i === 0 ? 'assets/clips/' + key : 'assets/compare/' + key + '-' + method.toLowerCase();
    v.preload = 'none';
    v.poster = path + '.jpg';
    v.src = path + '.mp4';
    v.defaultPlaybackRate = v.playbackRate = Number($('#rate').value);
  });
  thumbs.forEach((b,i) => b.setAttribute('aria-pressed',String(sceneIndex===i)));
  const thumb = thumbs[sceneIndex], rail = $('#scenes');
  rail.scrollLeft = thumb.offsetLeft - (rail.clientWidth - thumb.offsetWidth)/2;
  if (resume) playComparison();
}
function preciseTime(t) {
  const ticks = Math.round(100*t);
  return timeLabel(ticks / 100) + '.' + String(ticks % 100).padStart(2,'0');
}
function updateTime(t) {
  playhead = t;
  seek.value = t;
  seek.style.setProperty('--progress',(100*t/duration)+'%');
  const label = preciseTime(t);
  if ($('#clock').textContent !== label) $('#clock').textContent = label;
  const currentFrame = Math.min(Math.round(duration*fps),Math.floor(t*fps+.0001)+1);
  seek.setAttribute('aria-valuetext',label + ' of ' + preciseTime(duration) + ', frame ' + currentFrame);
}
function setPosition(v,t) {
  // Hold the last frame of shorter outputs. Never stretch a method's motion.
  if (v.readyState >= 1) v.currentTime = Math.min(t,Math.max(0,v.duration-.001));
}
function seekAll(t) {
  updateTime(t);
  for (const v of films) {
    if (v.preload !== 'auto') v.preload = 'auto';
    setPosition(v,t);
  }
}
function pauseComparison() {
  epoch++;
  running = false;
  cancelAnimationFrame(frame);
  films.forEach(v => v.pause());
  changeIcon($('#play'),'play','Play all six videos');
  statusLine.textContent = '';
}
function tick() {
  if (!running) return;
  // The VibeAvatar sound track is the clock. Outputs can differ by several frames.
  const t = master.currentTime;
  if (master.ended || t >= duration - .001) {
    pauseComparison();
    seekAll(duration);
    return;
  }
  updateTime(t);
  for (const v of films) {
    if (v === master || v.ended || v.seeking || v.readyState < 2 || t >= v.duration) continue;
    if (Math.abs(v.currentTime-t) > .06) setPosition(v,t);
  }
  frame = requestAnimationFrame(tick);
}
async function playComparison() {
  if (running) return;
  silence();
  if (playhead >= duration-.001) seekAll(0);
  statusLine.textContent = '';
  running = true;
  const request = ++epoch;
  const start = playhead;
  const timer = setTimeout(() => {
    if (request === epoch) statusLine.textContent = 'Loading comparison…';
  },550);
  changeIcon($('#play'),'pause','Pause all six videos');
  try {
    const active = films.filter(v => !(v.readyState >= 1 && start >= v.duration));
    await Promise.all(active.map(v => {
      if (v.error) v.load();
      v.playbackRate = Number($('#rate').value);
      return v.play();
    }));
    if (request !== epoch) return;
    statusLine.textContent = '';
    // If one player buffered long enough to miss the opening, restart together.
    if (Math.max(...active.map(v => v.currentTime)) - Math.min(...active.map(v => v.currentTime)) > .20) {
      seekAll(start);
      if (active.some(v => v.ended)) {
        pauseComparison();
        return playComparison();
      }
    }
    tick();
  } catch {
    if (request !== epoch) return;
    pauseComparison();
    statusLine.textContent = 'Playback was interrupted. Press play to reload this example.';
  } finally {clearTimeout(timer);}
}
function togglePlayback() {
  if (!running) return playComparison();
  pauseComparison();
  // Align the paused frames to the same instant for close inspection.
  if (!master.ended && master.readyState >= 2) updateTime(master.currentTime);
  films.forEach(v => {
    if (v !== master && v.readyState >= 2 && !v.ended) setPosition(v,playhead);
  });
}
// Step on the master time base. Other methods display the frame at the same time.
function stepFrame(direction) {
  const t = running ? master.currentTime : playhead;
  pauseComparison();
  const last = Math.round(duration * fps) - 1;
  const idx = Math.min(last, Math.floor(t * fps + .0001));
  const next = Math.max(0,Math.min(last,idx + direction));
  seekAll((next + .001) / fps);
}
on('#frame-back','click',() => stepFrame(-1));
on('#frame-forward','click',() => stepFrame(1));
on('#play','click',togglePlayback);
on('#prev-scene','click',() => setScene(sceneIndex-1));
on('#next-scene','click',() => setScene(sceneIndex+1));
on('#rate','change',e => films.forEach(v => {v.playbackRate = Number(e.target.value);}));
on('#sound','click',() => {
  master.muted = !master.muted;
  changeIcon($('#sound'),master.muted?'mute':'sound',master.muted?'Unmute comparison':'Mute comparison');
});
seek.addEventListener('input',() => {
  if (running) {resumeAfterSeek = true;pauseComparison();}
  seekAll(Number(seek.value));
});
seek.addEventListener('change',() => {
  if (resumeAfterSeek) playComparison();
  resumeAfterSeek = false;
});

function enlarge(state) {
  panel.classList.toggle('large',state);
  document.querySelectorAll('header, main > section:not(#comparisons),footer,#comparisons > :not(#comparison)').forEach(el => {el.inert = state;});
  changeIcon($('#maximize'),state?'shrink':'expand',state?'Restore comparison size':'Enlarge comparison');
  updateLoops();
}
on('#maximize','click',() => enlarge(!panel.classList.contains('large')));
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting && running) pauseComparison();
}).observe(panel);
document.addEventListener('visibilitychange',() => {
  if (document.hidden) {
    pauseComparison();
    clip.pause();
  }
  updateLoops();
});
document.addEventListener('keydown',e => {
  if (e.key === 'Escape') {
    if (detail >= 0) focusMethod(-1);
    else if (panel.classList.contains('large')) enlarge(false);
    if ($('#navigation').classList.contains('open')) {menu(false);$('#menu').focus();}
  }
  if (viewer.open && e.target !== clip && ['ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault();
    openClip(selected + (e.key === 'ArrowLeft' ? -1 : 1));
  }
  if (e.code === 'Space' && panel.classList.contains('large') && e.target === document.body) {
    e.preventDefault();
    togglePlayback();
  }
});
setScene(0);

// Tables 1 and 4 in the paper.
const results = [
  [
    ["EchoMimic", 40.776, 352.494, 0.851, 6.225, 9.169, 3.402, 1.856],
    ["FantasyTalking", 53.089, 506.815, 0.556, 3.086, 12.191, 3.314, 1.974],
    ["FLOAT", 25.848, 220.927, 0.842, 7.345, 8.172, 3.616, 2.021],
    ["Wan-S2V", 29.035, 317.665, 0.744, 7.669, 8.11, 3.629, 2.102],
    ["Hallo3", 26.277, 253.995, 0.729, 7.648, 8.571, 3.497, 2.024],
    ["VibeAvatar", 22.033, 166.913, 0.912, 8.639, 6.91, 3.678, 2.152]
  ],
  [
    ["EchoMimic", 69.339, 449.586, 0.845, 4.297, 8.485, 3.827, 2.257],
    ["FantasyTalking", 21.774, 330.826, 0.852, 4.009, 9.322, 3.748, 2.33],
    ["FLOAT", 18.754, 233.079, 0.839, 5.632, 7.771, 3.882, 2.358],
    ["Wan-S2V", 18.824, 233.341, 0.828, 6.092, 8.371, 4.016, 2.458],
    ["Hallo3", 24.418, 237.575, 0.823, 5.421, 8.046, 3.679, 2.103],
    ["VibeAvatar", 16.282, 220.975, 0.866, 6.134, 7.439, 4.121, 2.577]
  ]
];
const efficiency = [
  ['EchoMimic',      '3B',   '∼8 min',  '∼7 GB'],
  ['FantasyTalking', '14B',  '∼80 min', '∼51 GB'],
  ['Wan-S2V',        '14B',  '∼25 min', '∼57 GB'],
  ['Hallo3',         '10B',  '∼50 min', '∼70 GB'],
  ['FLOAT',          '0.6B', '<10 s',   '∼7 GB'],
  ['VibeAvatar',     '0.7B', '<10 s',   '∼3 GB']
];
const summaries = [
  'HDTF includes 15 clips of 15 seconds each from speakers held out during training. VibeAvatar achieves the best scores on all seven metrics.',
  'The RAVDESS test set contains 50 full-length clips from two held-out actors. VibeAvatar achieves the highest Sync-C and the lowest Sync-D.',
  'VibeAvatar generates a 10-second, 512 × 512 video in under 10 seconds using about 3 GB of GPU memory.'
];
const qualityLabels = ['Method','FID ↓','FVD ↓','CSIM ↑','Sync-C ↑','Sync-D ↓','VQA ↑','ASE ↑'];
const costLabels = ['Method','Parameters ↓','Inference time ↓','VRAM ↓'];
switcher('#dataset',i => {
  $('#benchmark-info').textContent = summaries[i];
  const cost = i === 2;
  const rows = cost ? efficiency : results[i];
  const labels = cost ? costLabels : qualityLabels;
  $('#metrics').replaceChildren(...labels.map(label => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    return th;
  }));
  const directions = cost ? [-1,-1,-1] : [-1,-1,1,1,-1,1,1];
  // Normalize displayed minute and second values before ranking. Equal values share a rank.
  const numeric = v => typeof v === 'number' ? v :
    parseFloat(v.replace(/^[∼<]/,'')) * (v.endsWith('min') ? 60 : 1);
  const ranking = directions.map((direction,col) =>
    rows.map(row => numeric(row[col+1])).sort((a,b) => (b-a)*direction));
  const scores = $('#scores');
  scores.replaceChildren();
  rows.forEach(([name,...values]) => {
    const row = scores.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = name;
    row.append(th);
    values.forEach((v,col) => {
      const rank = ranking[col].indexOf(numeric(v));
      const cell = row.insertCell();
      const value = cost ? v : v.toFixed(3);
      if (rank > 1) cell.textContent = value;
      else {
        const mark = document.createElement(rank === 0 ? 'strong' : 'u');
        mark.textContent = value;
        cell.append(mark);
      }
    });
  });
  $('.table-scroll').scrollLeft = 0;
});

let copyTimer;
on('#copy','click',async () => {
  const button = $('#copy');
  const code = $('#bibtex');
  let copied = false;
  try {
    await navigator.clipboard.writeText(code.textContent);
    copied = true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    try { copied = document.execCommand('copy'); } catch {}
    if (copied) selection.removeAllRanges();
  }
  button.classList.toggle('done',copied);
  changeIcon(button,copied?'check':'copy');
  button.querySelector('span').textContent = copied ? 'Copied' : 'Select and copy';
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => {
    button.classList.remove('done');
    changeIcon(button,'copy');
    button.querySelector('span').textContent = 'Copy BibTeX';
  },2100);
});


