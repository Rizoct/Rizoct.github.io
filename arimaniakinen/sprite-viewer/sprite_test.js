(async function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const statusEl = document.getElementById('status');
  const charSelect = document.getElementById('charSelect');
  const overlay = document.getElementById('overlay');
  const finalScoreEl = document.getElementById('finalScore');
  const restartBtn = document.getElementById('restartBtn');
  const loading = document.getElementById('loading');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = 320;
  }
  resize();
  window.addEventListener('resize', resize);

  const manifest = await fetch('animations.json').then(r => r.json()).catch(() => null);
  if (!manifest) {
    statusEl.textContent = 'Failed to load animations.json';
    loading.classList.add('hidden');
    return;
  }

  function rightEntries(anim) {
    return (anim ? anim.frames : []).map(f => ({ base: f.center, overlay: f.right }));
  }

  const imageCache = new Map();
  function loadImage(src) {
    return new Promise(resolve => {
      if (!src) { resolve(null); return; }
      if (imageCache.has(src)) { resolve(imageCache.get(src)); return; }
      const img = new Image();
      img.onload = () => { imageCache.set(src, img); resolve(img); };
      img.onerror = () => { imageCache.set(src, null); resolve(null); };
      img.src = src;
    });
  }
  async function preload(entries) {
    await Promise.all(entries.map(async e => {
      if (e.base) await loadImage(e.base);
      if (e.overlay) await loadImage(e.overlay);
    }));
  }

  const charSize = 128;
  const charWidth = 160;
  const gravity = 0.9;
  const jumpStrength = -15;

  const laneOffsets = [-48, -24, 0, 24, 48];

  let racers = [];
  let loadingRacers = false;
  let cameraX = 0;
  let challenge = null;
  let slowTimer = 0;
  let passBoost = 0;

  function makeRacer(char, isMain, laneIndex) {
    return {
      char, isMain, laneIndex,
      yLane: laneOffsets[laneIndex] || 0,
      x: 40,
      charY: 0,
      velY: 0,
      mode: 'run',
      landingTimer: 0,
      frameIndex: 0,
      frameTimer: 0,
      frames: [],
      framesSprint: [],
      framesJump: [],
      framesLand: [],
      speed: isMain ? 4 : (3.5 + Math.random() * 2.0),
      targetSpeed: 3.0 + Math.random() * 3.0,
      aiTimer: Math.floor(Math.random() * 60),
      passed: false,
      challenged: false,
    };
  }

  async function loadRacerFrames(r) {
    const anims = manifest.animations.filter(a => a.character === r.char);
    const normal = anims.find(a => a.id.endsWith('102')) || anims[0];
    const sprint = anims.find(a => a.id.endsWith('111')) || anims[0];
    const fN = rightEntries(normal);
    const fS = rightEntries(sprint);
    await preload(fN);
    await preload(fS);
    r.frames = fN;
    r.framesSprint = fS;
    if (r.isMain) {
      const jump = anims.find(a => a.id.endsWith('138')) || anims[0];
      const land = anims.find(a => a.id.endsWith('139')) || anims[0];
      const fJ = rightEntries(jump);
      const fL = rightEntries(land);
      await preload(fJ);
      await preload(fL);
      r.framesJump = fJ;
      r.framesLand = fL;
    }
  }

  async function loadRacers(mainChar) {
    if (loadingRacers) return;
    loadingRacers = true;
    loading.classList.remove('hidden');
    statusEl.textContent = 'Loading...';
    try {
      const others = manifest.characters.filter(c => c !== mainChar).slice(0, 4);
      const list = [makeRacer(mainChar, true, 2)];
      others.forEach((c, i) => {
        list.push(makeRacer(c, false, i < 2 ? i : i + 1));
      });
      await Promise.all(list.map(loadRacerFrames));
      racers = list;
      cameraX = 0;
      resetRace();
      statusEl.textContent = '';
    } catch (e) {
      console.error(e);
      statusEl.textContent = 'Load failed';
    } finally {
      loadingRacers = false;
      loading.classList.add('hidden');
    }
  }

  function resetRace() {
    for (const r of racers) {
      r.x = 40;
      r.charY = 0;
      r.velY = 0;
      r.mode = 'run';
      r.landingTimer = 0;
      r.frameIndex = 0;
      r.frameTimer = 0;
      r.passed = false;
      r.challenged = false;
    }
    cameraX = 0;
    challenge = null;
    slowTimer = 0;
    passBoost = 0;
    scoreEl.textContent = '0';
  }

  function populateCharSelect() {
    charSelect.innerHTML = '';
    for (const ch of manifest.characters) {
      const opt = document.createElement('option');
      opt.value = ch;
      opt.textContent = ch;
      charSelect.appendChild(opt);
    }
  }

  populateCharSelect();
  const defaultChar = manifest.characters.includes('Agnes Tachyon') ? 'Agnes Tachyon' : manifest.characters[0];
  charSelect.value = defaultChar;
  await loadRacers(defaultChar);

  charSelect.addEventListener('change', () => {
    loadRacers(charSelect.value);
  });
  restartBtn.addEventListener('click', resetRace);

  const keys = {};
  window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.key === 'Shift') { /* tracked via keys */ }
    const main = racers.find(r => r.isMain);
    if (!challenge && main && (e.code === 'Space' || e.code === 'ArrowUp') && main.charY === 0 && !loadingRacers) {
      main.velY = jumpStrength;
      e.preventDefault();
    }
    if (e.code === 'KeyR') {
      resetRace();
    }
  });
  window.addEventListener('keyup', e => {
    keys[e.code] = false;
  });

  function groundBaseY() {
    return canvas.height - 40;
  }

  function update() {
    if (loadingRacers || racers.length === 0) return;
    const main = racers.find(r => r.isMain);
    const shiftDown = !!keys['Shift'];
    let mainSpeed = shiftDown ? 6 : 4;
    if (slowTimer > 0) mainSpeed = Math.min(mainSpeed, 2);
    if (passBoost > 0) mainSpeed += 2;

    for (const r of racers) {
      if (r.isMain) {
        const wasAirborne = r.charY < 0;
        r.velY += gravity;
        r.charY += r.velY;
        let landed = false;
        if (r.charY > 0) {
          if (wasAirborne) landed = true;
          r.charY = 0;
          r.velY = 0;
        }
        if (landed) {
          r.landingTimer = Math.max(16, r.framesLand.length * 8);
        }

        let newMode;
        if (r.charY < 0 || r.velY !== 0) newMode = 'jump';
        else if (r.landingTimer > 0) newMode = 'land';
        else if (shiftDown) newMode = 'sprint';
        else newMode = 'run';

        if (newMode !== r.mode) {
          r.mode = newMode;
          r.frameIndex = 0;
          r.frameTimer = 0;
        }
        if (r.mode === 'land') {
          r.landingTimer = Math.max(0, r.landingTimer - 1);
        }

        r.x += mainSpeed;

        r.frameTimer++;
        const interval = (r.mode === 'jump' || r.mode === 'land') ? 16 : (shiftDown ? 7 : 10);
        const frames = r.mode === 'jump' ? r.framesJump
          : r.mode === 'land' ? r.framesLand
          : r.mode === 'sprint' ? r.framesSprint
          : r.frames;
        if (frames.length && r.frameTimer >= interval) {
          r.frameTimer = 0;
          r.frameIndex = (r.frameIndex + 1) % frames.length;
        }
      } else {
        r.aiTimer++;
        if (r.aiTimer > 45 + Math.random() * 60) {
          r.aiTimer = 0;
          let base = 2.5 + Math.random() * 3.5;
          if (main) {
            const gap = main.x - r.x;
            if (gap > 90) base += 1.2;
            else if (gap < -90) base -= 1.0;
          }
          r.targetSpeed = Math.max(2.0, Math.min(7.5, base));
        }
        if (r.speed < r.targetSpeed) {
          r.speed = Math.min(r.targetSpeed, r.speed + 0.08);
        } else {
          r.speed = Math.max(r.targetSpeed, r.speed - 0.08);
        }
        const newMode = r.speed > 4.2 ? 'sprint' : 'run';
        if (newMode !== r.mode) {
          r.mode = newMode;
          r.frameIndex = 0;
          r.frameTimer = 0;
        }
        // small jitter
        r.x += r.speed + (Math.random() - 0.5) * 0.3;
        r.frameTimer++;
        const frames = r.mode === 'sprint' && r.framesSprint.length ? r.framesSprint : r.frames;
        const interval = r.speed > 4.5 ? 7 : 10;
        if (frames.length && r.frameTimer >= interval) {
          r.frameTimer = 0;
          r.frameIndex = (r.frameIndex + 1) % frames.length;
        }
      }
    }

    if (challenge) {
      challenge.timeLeft--;
      const cursor = 1 - challenge.timeLeft / challenge.maxTime;
      if (challenge.timeLeft <= 0) {
        slowTimer = 150;
        statusEl.textContent = 'Too late! Slowed';
        challenge.bot.challenged = true;
        challenge = null;
      }
    }
    if (slowTimer > 0) slowTimer--;
    if (passBoost > 0) passBoost--;

    if (!challenge && main && !loadingRacers) {
      const bot = racers.find(r => !r.isMain && !r.passed && !r.challenged && r.x - main.x < 40 && r.x - main.x > -10);
      if (bot) {
        challenge = { bot, target: 0.7, zone: 0.12, timeLeft: 150, maxTime: 150 };
        statusEl.textContent = 'Timing! Press Space';
      }
    }

    if (main) {
      cameraX = Math.max(0, main.x - 80);
    }
  }

  function drawBackground(camX) {
    const w = canvas.width;
    const h = canvas.height;
    // sky
    ctx.fillStyle = '#7ec8e3';
    ctx.fillRect(0, 0, w, h * 0.62);
    // grass
    ctx.fillStyle = '#3a9d23';
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
    // subtle grass tufts
    ctx.fillStyle = '#2f8a1c';
    for (let x = (-camX % 32); x < w; x += 32) {
      ctx.fillRect(x + 8, h * 0.62 + 6, 3, 3);
      ctx.fillRect(x + 20, h * 0.62 + 14, 2, 2);
    }
  }

  function drawStartGate(camX) {
    const x = 30 - camX;
    const h = canvas.height;
    const top = h * 0.55;
    ctx.fillStyle = '#999';
    ctx.fillRect(x - 4, top, 8, h * 0.28);
    ctx.fillRect(x + 60, top, 8, h * 0.28);
    ctx.fillStyle = '#ddd';
    ctx.fillRect(x, top, 64, 8);
    ctx.fillStyle = '#111';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('START', x + 32, top - 4);
  }

  function drawRacer(r) {
    const screenX = r.x - cameraX;
    const gy = groundBaseY() + r.yLane;
    const drawY = gy - charSize + r.charY;

    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(screenX + charWidth / 2, gy + 6, charWidth * 0.4, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const frames = r.isMain
      ? (r.mode === 'jump' ? r.framesJump
        : r.mode === 'land' ? r.framesLand
        : r.mode === 'sprint' ? r.framesSprint
        : r.frames)
      : (r.mode === 'sprint' && r.framesSprint.length ? r.framesSprint : r.frames);

    ctx.imageSmoothingEnabled = false;
    if (frames.length) {
      const entry = frames[r.frameIndex % frames.length];
      ctx.save();
      ctx.translate(screenX + charWidth, drawY);
      ctx.scale(-1, 1);
      if (entry.base) {
        const img = imageCache.get(entry.base);
        if (img) ctx.drawImage(img, 0, 0, charWidth, charSize);
      }
      if (entry.overlay) {
        const img = imageCache.get(entry.overlay);
        if (img) ctx.drawImage(img, 0, 0, charWidth, charSize);
      }
      ctx.restore();
    }

    // name label
    ctx.fillStyle = '#fff';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(r.char, screenX + charWidth / 2, drawY - 4);
  }

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    drawBackground(cameraX);
    drawStartGate(cameraX);

    // draw by lane order (depth), no forced top for main
    const ordered = racers.slice().sort((a, b) => a.yLane - b.yLane);
    for (const r of ordered) drawRacer(r);

    if (challenge) {
      const bw = 220;
      const bh = 70;
      const bx = canvas.width / 2 - bw / 2;
      const by = 36;
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#7c9cff';
      ctx.strokeRect(bx, by, bw, bh);
      const cursor = 1 - challenge.timeLeft / challenge.maxTime;
      ctx.fillStyle = '#fff';
      ctx.font = '14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Press SPACE in zone', canvas.width / 2, by + 24);
      const barX = bx + 20;
      const barW = bw - 40;
      const barY = by + 46;
      ctx.fillStyle = '#444';
      ctx.fillRect(barX, barY, barW, 8);
      const zonePx = challenge.zone * barW;
      const targetPx = challenge.target * barW;
      ctx.fillStyle = 'rgba(124,156,255,0.45)';
      ctx.fillRect(barX + targetPx - zonePx, barY, zonePx * 2, 8);
      ctx.fillStyle = '#fff';
      ctx.fillRect(barX + cursor * barW - 2, barY - 4, 4, 16);
    }
  }

  window.addEventListener('keydown', e => {
    if (e.key === 'Shift') keys['Shift'] = true;
    if (challenge && e.code === 'Space') {
      const cursor = 1 - challenge.timeLeft / challenge.maxTime;
      const diff = Math.abs(cursor - challenge.target);
      if (diff <= challenge.zone) {
        challenge.bot.passed = true;
        const closeness = 1 - diff / challenge.zone;
        passBoost = Math.round(60 + closeness * 90);
        statusEl.textContent = diff < 0.04 ? 'Perfect!' : 'Great!';
      } else {
        const severity = Math.min(1, (diff - challenge.zone) / (1 - challenge.zone));
        slowTimer = Math.round(90 + severity * 120);
        statusEl.textContent = 'Miss! Slowed';
        challenge.bot.challenged = true;
      }
      challenge = null;
      e.preventDefault();
    }
    const main = racers.find(r => r.isMain);
    if (!challenge && main && (e.code === 'Space' || e.code === 'ArrowUp') && main.charY === 0 && !loadingRacers) {
      main.velY = jumpStrength;
      e.preventDefault();
    }
    if (e.code === 'KeyR') {
      resetRace();
    }
  });
  window.addEventListener('keyup', e => {
    if (e.key === 'Shift') keys['Shift'] = false;
  });

  function loop() {
    update();
    draw();
    requestAnimationFrame(loop);
  }
  loop();
})();