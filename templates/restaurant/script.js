/* BARA — house book
   Leaves are stacked in the right-hand slot (portrait: bottom slot).
   Flipping leaf i moves it to the opposite slot, where its reverse side
   becomes the page you read first. */
(function () {
  var book = document.getElementById("book");
  if (!book) return;

  var pages = Array.prototype.slice.call(book.querySelectorAll(".page"));
  var N = pages.length;
  var prevBtn = document.getElementById("prev");
  var nextBtn = document.getElementById("next");
  var folioEl = document.getElementById("pager-folio");
  var dotsEl = document.getElementById("pager-dots");

  var TURN = 900;
  var FOLIOS = ["cover", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "back"];

  var f = 0; // number of leaves lying in the left / top slot
  var timers = [];

  /* ── layout: z-order per slot ── */
  function layout() {
    pages.forEach(function (page, i) {
      if (page.classList.contains("turning")) return;
      page.style.zIndex = i < f ? String(i) : String(20 - i);
    });
  }

  function turn(page) {
    page.classList.add("turning");
    var t = setTimeout(function () {
      page.classList.remove("turning");
      layout();
      timers = timers.filter(function (x) { return x !== t; });
    }, TURN);
    timers.push(t);
  }

  /* ── readout ── */
  function label() {
    if (f === 0) return FOLIOS[0];
    if (f >= N) return FOLIOS[2 * N - 1];
    return FOLIOS[2 * f - 1] + " · " + FOLIOS[2 * f];
  }

  function sync() {
    folioEl.textContent = label();
    prevBtn.disabled = f === 0;
    nextBtn.disabled = f === N;
    Array.prototype.forEach.call(dotsEl.children, function (dot, i) {
      if (i === f) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
    book.classList.toggle("is-closed", f === 0);
    layout();
  }

  /* ── movement ── */
  function go(target) {
    target = Math.max(0, Math.min(N, target));
    if (target === f) return;
    var forward = target > f;
    if (forward) {
      for (var i = f; i < target; i++) {
        f = i + 1;
        pages[i].classList.add("flipped");
        turn(pages[i]);
      }
    } else {
      for (var j = f - 1; j >= target; j--) {
        pages[j].classList.remove("flipped");
        turn(pages[j]);
        f = j;
      }
    }
    sync();
  }

  function next() { go(f + 1); }
  function prev() { go(f - 1); }

  /* ── controls ── */
  nextBtn.addEventListener("click", next);
  prevBtn.addEventListener("click", prev);

  // dots: one per state, closed book included
  for (var s = 0; s <= N; s++) {
    (function (state) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Go to page " + state);
      b.addEventListener("click", function () { go(state); });
      dotsEl.appendChild(b);
    })(s);
  }

  // clicking the closed cover opens it
  book.addEventListener("click", function (e) {
    if (f !== 0) return;
    if (e.target.closest("a")) return;
    next();
  });

  // table of contents links jump to the spread that holds that leaf
  document.querySelectorAll('.index a[href^="#leaf-"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var m = /leaf-(\d+)/.exec(a.getAttribute("href"));
      if (!m) return;
      e.preventDefault();
      go(parseInt(m[1], 10));
    });
  });

  // keyboard
  window.addEventListener("keydown", function (e) {
    if (e.target.closest("a, button, input, textarea")) {
      // let Space / Enter keep their native job on the focused control
      if (!/^(Arrow\w+|PageUp|PageDown|Home|End)$/.test(e.key)) return;
    }
    if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") {
      e.preventDefault(); next();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") {
      e.preventDefault(); prev();
    } else if (e.key === "Home") {
      e.preventDefault(); go(0);
    } else if (e.key === "End") {
      e.preventDefault(); go(N);
    }
  });

  // swipe
  var sx = 0, sy = 0, tracking = false;
  var stage = document.getElementById("stage");
  stage.addEventListener("touchstart", function (e) {
    if (e.touches.length !== 1) return;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });

  stage.addEventListener("touchend", function (e) {
    if (!tracking) return;
    tracking = false;
    var dx = e.changedTouches[0].clientX - sx;
    var dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      dx < 0 ? next() : prev();
    } else if (Math.abs(dy) > 64 && Math.abs(dy) > Math.abs(dx)) {
      dy < 0 ? next() : prev();
    }
  }, { passive: true });

  sync();
})();
