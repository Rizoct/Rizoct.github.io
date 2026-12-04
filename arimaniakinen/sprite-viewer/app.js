(async function () {
  const frameBase = document.getElementById('frameBase');
  const frameOverlay = document.getElementById('frameOverlay');
  const frameInfo = document.getElementById('frameInfo');
  const title = document.getElementById('title');
  const charSelect = document.getElementById('charSelect');

  function prettyName(ch) {
    return ch.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
  function updateTitle(ch) {
    title.textContent = prettyName(ch) + ' — Sprite Animation';
  }
  const animSelect = document.getElementById('animSelect');
  const dirSelect = document.getElementById('dirSelect');
  const fpsInput = document.getElementById('fps');
  const fpsVal = document.getElementById('fpsVal');
  const scaleInput = document.getElementById('scale');
  const scaleVal = document.getElementById('scaleVal');
  const playBtn = document.getElementById('playBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const loopChk = document.getElementById('loop');

  let manifest;
  try {
    const res = await fetch('animations.json');
    manifest = await res.json();
  } catch (e) {
    frameInfo.textContent = 'Failed to load animations.json';
    return;
  }

  let currentChar = null;
  let currentDir = 'center';
  let frames = [];

  const preloadCache = new Set();
  function preloadImage(src) {
    if (!src || preloadCache.has(src)) return;
    preloadCache.add(src);
    const img = new Image();
    img.src = src;
  }
  let index = 0;
  let timer = null;
  let playing = false;

  function animationsForChar(ch) {
    return manifest.animations.filter(a => a.character === ch);
  }

  function preloadAnimation(anim) {
    for (const f of anim.frames) {
      preloadImage(f.center);
      preloadImage(f.left);
      preloadImage(f.right);
    }
  }

  function preloadCharacter(ch) {
    const anims = animationsForChar(ch);
    let i = 0;
    function batch() {
      const start = i;
      while (i < anims.length && i - start < 2) {
        preloadAnimation(anims[i]);
        i++;
      }
      if (i < anims.length) setTimeout(batch, 100);
    }
    batch();
  }

  function populateCharSelect() {
    for (const ch of manifest.characters) {
      const opt = document.createElement('option');
      opt.value = ch;
      opt.textContent = ch.replace(/_/g, ' ');
      charSelect.appendChild(opt);
    }
  }

  function populateAnimSelect(ch) {
    animSelect.innerHTML = '';
    for (const a of animationsForChar(ch)) {
      const opt = document.createElement('option');
      opt.value = a.id;
      opt.textContent = a.id;
      animSelect.appendChild(opt);
    }
  }

  function countDir(anim, dir) {
    if (dir === 'center') return anim.frames.filter(f => f.center).length;
    if (dir === 'left') return anim.frames.filter(f => f.left).length;
    if (dir === 'right') return anim.frames.filter(f => f.right).length;
    return 0;
  }

  function availableDirs(anim) {
    const dirs = [];
    for (const d of ['center', 'left', 'right']) {
      if (countDir(anim, d) > 0) dirs.push(d);
    }
    return dirs;
  }

  function buildEntries(anim, dir) {
    return anim.frames
      .map(f => {
        if (dir === 'center') return { base: f.center, overlay: null };
        if (dir === 'left') return { base: f.center, overlay: f.left };
        if (dir === 'right') return { base: f.center, overlay: f.right };
        return { base: f.center, overlay: null };
      })
      .filter(e => e.base || e.overlay);
  }

  function loadAnimation(id, dir, ch) {
    const character = ch || currentChar;
    const anim = manifest.animations.find(a => a.id === id && a.character === character);
    if (!anim) return;
    let chosen = dir;
    if (countDir(anim, chosen) === 0) {
      const dirs = availableDirs(anim);
      chosen = dirs[0] || 'center';
      dirSelect.value = chosen;
    }
    currentChar = anim.character;
    charSelect.value = currentChar;
    updateTitle(currentChar);
    preloadAnimation(anim);
    currentDir = chosen;
    frames = buildEntries(anim, chosen);
    index = 0;
    showFrame();
    updateDirOptions(anim);
  }

  function updateDirOptions(anim) {
    for (const opt of dirSelect.options) {
      const has = countDir(anim, opt.value) > 0;
      opt.disabled = !has;
      opt.textContent = opt.value.charAt(0).toUpperCase() + opt.value.slice(1) + (has ? ` (${countDir(anim, opt.value)})` : ' (none)');
    }
  }

  function showFrame() {
    if (!frames.length) {
      frameInfo.textContent = 'No frames';
      frameBase.removeAttribute('src');
      frameOverlay.removeAttribute('src');
      frameOverlay.style.display = 'none';
      return;
    }
    const entry = frames[index];
    const scale = parseInt(scaleInput.value, 10);
    const size = (64 * scale) + 'px';
    if (entry.base) {
      frameBase.src = entry.base;
      frameBase.style.display = 'block';
    } else {
      frameBase.removeAttribute('src');
      frameBase.style.display = 'none';
    }
    frameBase.style.width = size;
    frameBase.style.height = size;
    const flip = currentDir === 'right' ? 'scaleX(-1)' : 'none';
    frameBase.style.transform = flip;
    frameOverlay.style.transform = flip;
    if (entry.overlay) {
      frameOverlay.src = entry.overlay;
      frameOverlay.style.display = 'block';
      frameOverlay.style.width = size;
      frameOverlay.style.height = size;
    } else {
      frameOverlay.removeAttribute('src');
      frameOverlay.style.display = 'none';
    }
    frameInfo.textContent = `${index + 1} / ${frames.length}`;
  }

  function tick() {
    if (!frames.length) return;
    index++;
    if (index >= frames.length) {
      if (loopChk.checked) index = 0;
      else { index = frames.length - 1; stop(); return; }
    }
    showFrame();
  }

  function play() {
    if (playing) return;
    playing = true;
    const fps = parseInt(fpsInput.value, 10) || 12;
    timer = setInterval(tick, 1000 / fps);
  }
  function stop() {
    playing = false;
    if (timer) { clearInterval(timer); timer = null; }
  }
  function restartTimer() {
    if (playing) { stop(); play(); }
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function renderFrameCanvas(entry) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    // color key for transparency
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, 64, 64);
    const flip = currentDir === 'right';
    async function draw(src) {
      if (!src) return;
      const img = await loadImage(src);
      ctx.save();
      if (flip) { ctx.translate(64, 0); ctx.scale(-1, 1); }
      ctx.drawImage(img, 0, 0, 64, 64);
      ctx.restore();
    }
    await draw(entry.base);
    await draw(entry.overlay);
    return canvas;
  }

  async function downloadGif() {
    if (!frames.length) return;
    downloadBtn.disabled = true;
    const originalText = downloadBtn.textContent;
    downloadBtn.textContent = 'Rendering...';
    try {
      const fps = parseInt(fpsInput.value, 10) || 12;
      const delay = Math.max(20, Math.round(1000 / fps));
      const gif = new GIF({
        workers: 2,
        quality: 10,
        workerScript: 'lib/gif.worker.js',
        width: 64,
        height: 64,
        transparent: 0xff00ff,
        background: '#ff00ff',
        repeat: 0
      });
      for (const entry of frames) {
        const canvas = await renderFrameCanvas(entry);
        gif.addFrame(canvas, { delay, copy: true });
      }
      gif.on('finished', function (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = currentChar + '_' + animSelect.value + '_' + currentDir + '.gif';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        downloadBtn.disabled = false;
        downloadBtn.textContent = originalText;
      });
      gif.render();
    } catch (e) {
      console.error(e);
      downloadBtn.disabled = false;
      downloadBtn.textContent = originalText;
    }
  }

  populateCharSelect();
  const defaultChar = manifest.characters.includes('agnes_tachyon') ? 'agnes_tachyon' : manifest.characters[0];
  charSelect.value = defaultChar;
  currentChar = defaultChar;
  updateTitle(defaultChar);
  populateAnimSelect(defaultChar);
  preloadCharacter(defaultChar);
  const defaultAnim = animationsForChar(defaultChar).find(a => a.id.endsWith('200')) || animationsForChar(defaultChar)[0];
  animSelect.value = defaultAnim.id;
  loadAnimation(animSelect.value, dirSelect.value, defaultChar);

  charSelect.addEventListener('change', () => {
    currentChar = charSelect.value;
    updateTitle(currentChar);
    populateAnimSelect(currentChar);
    preloadCharacter(currentChar);
    const first = animationsForChar(currentChar)[0];
    animSelect.value = first.id;
    loadAnimation(first.id, dirSelect.value, currentChar);
  });
  animSelect.addEventListener('change', () => loadAnimation(animSelect.value, dirSelect.value, currentChar));
  dirSelect.addEventListener('change', () => loadAnimation(animSelect.value, dirSelect.value, currentChar));
  fpsInput.addEventListener('input', () => { fpsVal.textContent = fpsInput.value; restartTimer(); });
  scaleInput.addEventListener('input', () => { scaleVal.textContent = scaleInput.value; showFrame(); });
  playBtn.addEventListener('click', play);
  pauseBtn.addEventListener('click', stop);
  prevBtn.addEventListener('click', () => { if (!frames.length) return; index = (index - 1 + frames.length) % frames.length; showFrame(); });
  nextBtn.addEventListener('click', () => { if (!frames.length) return; index = (index + 1) % frames.length; showFrame(); });
  loopChk.addEventListener('change', () => {});
  downloadBtn.addEventListener('click', downloadGif);

  // preload first few
})();
