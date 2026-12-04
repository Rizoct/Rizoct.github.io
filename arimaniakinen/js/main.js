/* ============================================================
   ARIMANIA-KINEN — interactions
   · rAF scroll loop: progress bar, hero parallax, hero depth
   · IntersectionObserver: 3D reveal ([data-3d]) + active nav
   · pointer tilt on .tilt elements
   · runner slot image loader
   ============================================================ */
(() => {
  "use strict";

  const doc = document;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  /* ---------- scroll progress + nav state ---------- */
  const progressBar = doc.getElementById("progressBar");
  const nav = doc.getElementById("nav");
  const hero = doc.getElementById("hero");
  const heroContent = hero && hero.querySelector(".hero__content");
  const parallaxLayers = [...doc.querySelectorAll("[data-speed]")];

  let ticking = false;

  function onScrollFrame() {
    ticking = false;
    const y = scrollY;
    const vh = innerHeight;

    // progress bar
    const max = doc.documentElement.scrollHeight - vh;
    if (progressBar) progressBar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

    // nav background
    if (nav) nav.classList.toggle("is-scrolled", y > 30);

    if (reduced || !hero) return;

    // hero parallax — far layers drift slower, near ground faster
    for (const layer of parallaxLayers) {
      const speed = parseFloat(layer.dataset.speed) || 0;
      layer.style.transform = `translate3d(0, ${y * speed}px, 0)`;
    }

    // hero content recedes in Z as you scroll away (3D depth)
    if (heroContent) {
      const h = hero.offsetHeight || vh;
      const p = clamp(y / (h * 0.9), 0, 1);
      if (p < 1) {
        heroContent.style.transform =
          `translate3d(0, ${p * 70}px, ${-p * 340}px) rotateX(${p * 12}deg)`;
        heroContent.style.opacity = String(1 - p * 1.15);
      } else {
        heroContent.style.opacity = "0";
      }
    }
  }

  function requestScrollFrame() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScrollFrame);
    }
  }
  addEventListener("scroll", requestScrollFrame, { passive: true });
  addEventListener("resize", requestScrollFrame);
  onScrollFrame();

  /* ---------- 3D reveal for [data-3d] (staggered per group) ---------- */
  const depthItems = [...doc.querySelectorAll("[data-3d]")];
  // stagger: elements sharing the same parent enter one after another
  const groups = new Map();
  for (const el of depthItems) {
    const parent = el.parentElement;
    const i = groups.get(parent) || 0;
    el.style.setProperty("--d3d", `${Math.min(i, 5) * 0.1}s`);
    groups.set(parent, i + 1);
  }
  if (reduced) {
    depthItems.forEach(el => el.classList.add("in-view"));
  } else {
    const io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          io.unobserve(entry.target);
        }
      }
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
    depthItems.forEach(el => io.observe(el));
  }

  /* ---------- active nav link ---------- */
  const navLinks = [...doc.querySelectorAll('.nav__links a[href^="#"]')];
  const sectionByLink = navLinks
    .map(a => ({ a, section: doc.querySelector(a.getAttribute("href")) }))
    .filter(x => x.section);

  if (sectionByLink.length) {
    const spy = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const hit = sectionByLink.find(x => x.section === entry.target);
        if (!hit) continue;
        navLinks.forEach(a => a.classList.toggle("is-active", a === hit.a));
      }
    }, { rootMargin: "-40% 0px -55% 0px" });
    sectionByLink.forEach(x => spy.observe(x.section));
  }

  /* ---------- pointer tilt (.tilt) ---------- */
  if (!reduced && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    doc.querySelectorAll(".tilt").forEach(el => {
      el.addEventListener("pointermove", e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;   // -0.5 .. 0.5
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.classList.add("is-tilting");
        el.style.transform =
          `rotateY(${px * 14}deg) rotateX(${-py * 14}deg) translateZ(14px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.classList.remove("is-tilting");
        el.style.transform = "";
      });
    });
  }

  /* ---------- hero confetti ---------- */
  const confettiHost = doc.getElementById("confetti");
  if (confettiHost && !reduced) {
    const colors = ["#ff6fa5", "#ffd34e", "#37c665", "#ffffff", "#5cc0ff"];
    const frag = doc.createDocumentFragment();
    for (let i = 0; i < 22; i++) {
      const piece = doc.createElement("span");
      piece.className = "confetti";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.animationDuration = `${7 + Math.random() * 9}s`;
      piece.style.animationDelay = `${-Math.random() * 16}s`;
      piece.style.setProperty("--sway", `${(Math.random() - 0.5) * 220}px`);
      piece.style.width = `${6 + Math.random() * 7}px`;
      piece.style.height = `${10 + Math.random() * 10}px`;
      frag.appendChild(piece);
    }
    confettiHost.appendChild(frag);
  }

  /* ---------- runner slots ----------
     Fill data-src in index.html with your asset paths, e.g.
     data-src="assets/images/characters/special-week.png"
     Empty/missing → the placeholder stays put. */
  doc.querySelectorAll(".runner[data-src]").forEach(fig => {
    const src = (fig.dataset.src || "").trim();
    if (!src) return;
    const img = fig.querySelector(".runner__img");
    if (!img) return;
    img.addEventListener("load", () => {
      img.hidden = false;
      fig.classList.add("is-loaded");
    }, { once: true });
    img.addEventListener("error", () => { img.hidden = true; }, { once: true });
    img.src = src;
  });

  /* ---------- mobile nav ---------- */
  const burger = doc.getElementById("navBurger");
  const links = doc.getElementById("navLinks");
  if (burger && links) {
    const setOpen = open => {
      links.classList.toggle("is-open", open);
      burger.setAttribute("aria-expanded", String(open));
      doc.body.style.overflow = open ? "hidden" : "";
    };
    burger.addEventListener("click", () =>
      setOpen(!links.classList.contains("is-open")));
    links.addEventListener("click", e => {
      if (e.target.closest("a")) setOpen(false);
    });
    addEventListener("keydown", e => {
      if (e.key === "Escape") setOpen(false);
    });
  }

  /* ---------- footer year ---------- */
  const year = doc.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
