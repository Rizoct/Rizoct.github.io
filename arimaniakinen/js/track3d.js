/* ============================================================
   ARIMANIA-KINEN — 3D scroll fly-through (three.js)
   A sticky canvas: scrolling flies the camera down the 2500m
   turf course — rails, grandstands, clouds, distance posts and
   the finish wire. Progress also drives the HUD meter.
   Degrades to a static message if WebGL/CDN is unavailable.
   ============================================================ */
import * as THREE from "three";

const section = document.getElementById("track");
const canvas = document.getElementById("trackCanvas");
const fallback = document.getElementById("trackFallback");
const meterFill = document.getElementById("trackMeterFill");
const meterLabel = document.getElementById("trackMeterLabel");
const captions = [...document.querySelectorAll(".track3d__caption")];

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function showFallback() {
  if (fallback) fallback.hidden = false;
  if (canvas) canvas.style.display = "none";
}

if (!section || !canvas) {
  // nothing to do
} else {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  } catch (err) {
    console.warn("3D fly-through unavailable:", err);
    renderer = null;
  }

  if (!renderer) {
    showFallback();
  } else {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const SKY = 0x8fd7ff;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(SKY);
    scene.fog = new THREE.Fog(SKY, 70, 420);

    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 900);

    /* ---------- lighting ---------- */
    scene.add(new THREE.HemisphereLight(0xdff4ff, 0x2f9e4d, 1.1));
    const sun = new THREE.DirectionalLight(0xffffff, 1.7);
    sun.position.set(40, 90, 30);
    scene.add(sun);

    const COURSE = 520; // world units the camera travels (2500 m)

    /* ---------- turf course ---------- */
    // mowing stripes
    const stripeCv = document.createElement("canvas");
    stripeCv.width = 64;
    stripeCv.height = 512;
    const sctx = stripeCv.getContext("2d");
    for (let i = 0; i < 16; i++) {
      sctx.fillStyle = i % 2 ? "#3ecb6e" : "#33b862";
      sctx.fillRect(0, (i * 512) / 16, 64, 512 / 16);
    }
    const stripeTex = new THREE.CanvasTexture(stripeCv);
    stripeTex.wrapS = stripeTex.wrapT = THREE.RepeatWrapping;
    stripeTex.repeat.set(1, 26);
    stripeTex.colorSpace = THREE.SRGBColorSpace;

    const track = new THREE.Mesh(
      new THREE.PlaneGeometry(38, COURSE + 140),
      new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 1 })
    );
    track.rotation.x = -Math.PI / 2;
    track.position.z = -COURSE / 2 + 40;
    scene.add(track);

    // grass outfield
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(900, COURSE + 600),
      new THREE.MeshStandardMaterial({ color: 0x2fa755, roughness: 1 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -0.12, -COURSE / 2 + 40);
    scene.add(grass);

    // white rails + posts
    const railMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
    const postGeo = new THREE.BoxGeometry(0.35, 2, 0.35);
    const postCount = Math.floor(COURSE / 9);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.7, COURSE + 140), railMat);
      rail.position.set(side * 19, 1.5, -COURSE / 2 + 40);
      scene.add(rail);

      const posts = new THREE.InstancedMesh(postGeo, railMat, postCount);
      const m = new THREE.Matrix4();
      for (let i = 0; i < postCount; i++) {
        m.setPosition(side * 19, 0.9, 60 - i * 9);
        posts.setMatrixAt(i, m);
      }
      scene.add(posts);
    }

    // lane lines
    const laneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
    for (const x of [-9.5, 0, 9.5]) {
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.3, COURSE + 140), laneMat);
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(x, 0.02, -COURSE / 2 + 40);
      scene.add(lane);
    }

    /* ---------- distance posts (500m markers) ---------- */
    function labelTexture(text) {
      const cv = document.createElement("canvas");
      cv.width = 256;
      cv.height = 128;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#0f2138";
      ctx.fillRect(0, 0, 256, 128);
      ctx.strokeStyle = "#ffd34e";
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, 244, 116);
      ctx.fillStyle = "#fffdf5";
      ctx.font = "bold 58px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 128, 68);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    for (let i = 1; i <= 5; i++) {
      const z = 40 - (i * COURSE) / 5;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 7, 10), postMat);
      pole.position.set(-21, 3.5, z);
      scene.add(pole);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(5, 2.5),
        new THREE.MeshBasicMaterial({ map: labelTexture(`${i * 500}m`), side: THREE.DoubleSide })
      );
      sign.position.set(-21, 7.6, z);
      sign.rotation.y = Math.PI / 2;
      scene.add(sign);
    }

    /* ---------- grandstands ---------- */
    const standLight = new THREE.MeshStandardMaterial({ color: 0xf4f8fb, roughness: 0.9 });
    const standPink = new THREE.MeshStandardMaterial({ color: 0xff6fa5, roughness: 0.8 });
    const standGold = new THREE.MeshStandardMaterial({ color: 0xffd34e, roughness: 0.8 });
    const standMats = [standLight, standPink, standGold];
    for (let i = 0; i < 10; i++) {
      const z = 20 - i * 58;
      for (const side of [-1, 1]) {
        const h = 11 + (i % 3) * 5;
        const stand = new THREE.Mesh(new THREE.BoxGeometry(20, h, 44), standMats[(i + (side > 0 ? 1 : 0)) % 3]);
        stand.position.set(side * 56, h / 2, z);
        stand.rotation.y = side * 0.1;
        scene.add(stand);
      }
    }

    /* ---------- start gate & finish wire ---------- */
    const gateMat = new THREE.MeshStandardMaterial({ color: 0x0f2138, roughness: 0.6 });
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 14, 1.4), gateMat);
      pillar.position.set(side * 19, 7, 40);
      scene.add(pillar);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(40, 2.4, 1.6), gateMat);
    lintel.position.set(0, 13.4, 40);
    scene.add(lintel);

    const finishZ = 40 - COURSE;
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 16, 1.4), gateMat);
      pillar.position.set(side * 19, 8, finishZ);
      scene.add(pillar);
    }
    // chequered finish band
    const wireCv = document.createElement("canvas");
    wireCv.width = 256;
    wireCv.height = 32;
    const wctx = wireCv.getContext("2d");
    for (let i = 0; i < 16; i++) {
      wctx.fillStyle = i % 2 ? "#fff" : "#0f2138";
      wctx.fillRect(i * 16, 0, 16, 32);
    }
    const wireTex = new THREE.CanvasTexture(wireCv);
    wireTex.wrapS = THREE.RepeatWrapping;
    wireTex.repeat.x = 6;
    wireTex.colorSpace = THREE.SRGBColorSpace;
    const wire = new THREE.Mesh(
      new THREE.BoxGeometry(40, 2.6, 0.5),
      new THREE.MeshBasicMaterial({ map: wireTex })
    );
    wire.position.set(0, 15, finishZ);
    scene.add(wire);

    /* ---------- G1 badge hovering over the finish ---------- */
    new THREE.TextureLoader().load(
      "assets/images/arima_logo.png",
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        const badge = new THREE.Mesh(
          new THREE.CircleGeometry(9, 64),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true })
        );
        badge.position.set(0, 24, finishZ - 6);
        badge.name = "badge";
        scene.add(badge);
        badgeMesh = badge;
      },
      undefined,
      () => {} // logo missing → scene still works
    );
    let badgeMesh = null;

    /* ---------- clouds ---------- */
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
    const puffGeo = new THREE.SphereGeometry(1, 14, 10);
    const clouds = [];
    for (let i = 0; i < 22; i++) {
      const g = new THREE.Group();
      for (let p = 0; p < 4; p++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 5);
        puff.scale.setScalar(2 + Math.random() * 3);
        g.add(puff);
      }
      g.position.set((Math.random() - 0.5) * 260, 40 + Math.random() * 40, 40 - Math.random() * (COURSE + 200));
      clouds.push(g);
      scene.add(g);
    }

    /* ---------- sparkles ---------- */
    const SPARKS = 320;
    const sparkGeo = new THREE.BufferGeometry();
    const pos = new Float32Array(SPARKS * 3);
    for (let i = 0; i < SPARKS; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 170;
      pos[i * 3 + 1] = Math.random() * 50 + 2;
      pos[i * 3 + 2] = 50 - Math.random() * (COURSE + 160);
    }
    sparkGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const sparks = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, transparent: true, opacity: 0.8, depthWrite: false })
    );
    scene.add(sparks);

    /* ---------- scroll progress ---------- */
    let target = 0;
    let progress = 0;

    function measure() {
      const rect = section.getBoundingClientRect();
      const scrollable = rect.height - innerHeight;
      target = scrollable > 0 ? Math.min(Math.max(-rect.top / scrollable, 0), 1) : 0;
    }
    measure();
    addEventListener("scroll", measure, { passive: true });

    /* ---------- HUD ---------- */
    let lastStep = -1;
    function updateHud(p) {
      if (meterFill) meterFill.style.transform = `scaleX(${p})`;
      if (meterLabel) meterLabel.textContent = `${Math.round(p * 2500)}m`;
      const step = p < 0.34 ? 0 : p < 0.7 ? 1 : 2;
      if (step !== lastStep) {
        lastStep = step;
        captions.forEach((c) => c.classList.toggle("is-active", +c.dataset.step === step));
      }
    }
    updateHud(0);

    /* ---------- resize ---------- */
    function resize() {
      const w = canvas.clientWidth || innerWidth;
      const h = canvas.clientHeight || innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    resize();
    addEventListener("resize", resize);

    /* ---------- loop ---------- */
    const clock = new THREE.Clock();
    let visible = true;
    // only render while the sticky section is on screen
    new IntersectionObserver(
      (entries) => { visible = entries[0].isIntersecting; },
      { threshold: 0 }
    ).observe(section);

    function tick() {
      requestAnimationFrame(tick);
      if (!visible) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      progress += (target - progress) * Math.min(1, dt * 6);
      const p = progress;

      // camera: launch out of the gate, weave down the straight, rise at the wire
      const z = 56 - p * COURSE;
      const sway = Math.sin(p * Math.PI * 2.4) * 6;
      const height = 6.5 + Math.sin(p * Math.PI) * 5 + Math.pow(p, 3) * 16;

      camera.position.set(sway, height, z);
      camera.lookAt(sway * 0.35, 5 + p * 10, z - 55);
      camera.rotation.z = Math.sin(p * Math.PI * 2.4) * 0.055;

      if (!reduced) {
        clouds.forEach((c, i) => {
          c.position.x += dt * (1.2 + (i % 4) * 0.5);
          if (c.position.x > 150) c.position.x = -150;
        });
        sparks.rotation.y = Math.sin(t * 0.2) * 0.03;
        if (badgeMesh) {
          badgeMesh.lookAt(camera.position);
          badgeMesh.position.y = 24 + Math.sin(t * 1.3) * 1.1;
        }
      }

      updateHud(p);
      renderer.render(scene, camera);
    }
    tick();
  }
}
