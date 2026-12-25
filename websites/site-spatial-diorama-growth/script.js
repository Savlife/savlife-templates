/* =====================================================================
   SavLife Pro Template: Spatial Diorama 3D Pro — script.js
   Pure Vanilla JS IIFE ("use strict"): UI + Tracking + Full 360° 3D Room
   ===================================================================== */
(function () {
  "use strict";

  var doc = document;
  var body = doc.body;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };

  var SECTIONS = ["hero", "gallery", "cabinet", "reviews", "mail"];
  var SOUND_KEY = "savlife-diorama-sound";
  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reducedMotion = !!(mq && mq.matches);
  if (mq) {
    var onMq = function () { reducedMotion = mq.matches; };
    if (mq.addEventListener) mq.addEventListener("change", onMq);
  }

  /* ---------- Footer Year ---------- */
  var yrEl = $("#yrNow");
  if (yrEl) yrEl.textContent = String(new Date().getFullYear());

  /* ---------- Safe Analytics Hook (SavLifeTrack) ---------- */
  function track(eventName) {
    try {
      if (typeof window.SavLifeTrack === "function") {
        window.SavLifeTrack(eventName);
      }
    } catch (e) { /* safe no-op */ }
  }

  doc.addEventListener("click", function (e) {
    var link = e.target && e.target.closest ? e.target.closest("a") : null;
    if (!link) return;
    var href = (link.getAttribute("href") || "").toLowerCase();
    var custom = link.getAttribute("data-track");
    if (href.indexOf("tel:") === 0) {
      track(custom || "call_click");
    } else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) {
      track(custom || "whatsapp_click");
    } else if (custom) {
      track(custom);
    }
  });

  /* ---------- Graceful Empty-State Handling & Image Fallback ---------- */
  function isEffectivelyEmpty(el) {
    if (!el) return true;
    var raw = el.innerHTML.replace(/\{\{[A-Z0-9_]+\}\}/g, "").replace(/<!--[\s\S]*?-->/g, "").trim();
    return raw.length === 0;
  }

  function applyEmptyStates() {
    var checks = [
      { box: "#servicesContainer", empty: "#servicesEmpty" },
      { box: "#galleryContainer", empty: "#galleryEmpty" },
      { box: "#reviewsContainer", empty: "#reviewsEmpty" }
    ];
    checks.forEach(function (c) {
      var box = $(c.box);
      var empty = $(c.empty);
      if (!box || !empty) return;
      var imgs = $$("img", box);
      imgs.forEach(function (img) {
        img.addEventListener("error", function () {
          img.style.display = "none";
          var visible = imgs.filter(function (i) { return i.style.display !== "none"; });
          if (visible.length === 0) {
            box.hidden = true;
            empty.hidden = false;
          }
        });
      });
      if (isEffectivelyEmpty(box)) {
        box.hidden = true;
        empty.hidden = false;
      }
    });
  }
  applyEmptyStates();

  /* ---------- Subtle Web Audio (Marimba footsteps + Glass chimes) ---------- */
  var Sound = {
    ctx: null,
    enabled: true,
    stepIdx: 0,
    load: function () {
      try { if (localStorage.getItem(SOUND_KEY) === "off") this.enabled = false; } catch (e) {}
    },
    save: function () {
      try { localStorage.setItem(SOUND_KEY, this.enabled ? "on" : "off"); } catch (e) {}
    },
    arm: function () {
      if (!this.enabled) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
      }
      if (this.ctx.state === "suspended" && this.ctx.resume) {
        this.ctx.resume().catch(function () {});
      }
    },
    tone: function (freq, dur, vol, type, delay) {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
      var t = this.ctx.currentTime + (delay || 0);
      var o = this.ctx.createOscillator();
      var g = this.ctx.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol || 0.08, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.04);
    },
    tap: function () {
      var notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      this.tone(notes[this.stepIdx++ % notes.length], 0.16, 0.05, "triangle", 0);
    },
    chime: function () {
      this.tone(659.25, 0.45, 0.06, "sine", 0);
      this.tone(987.77, 0.45, 0.045, "sine", 0.06);
      this.tone(1318.51, 0.55, 0.035, "sine", 0.12);
    },
    hop: function () {
      this.tone(440, 0.14, 0.055, "sine", 0);
      this.tone(660, 0.16, 0.045, "sine", 0.05);
    }
  };
  Sound.load();

  var soundBtn = $("#soundBtn");
  if (soundBtn) {
    soundBtn.setAttribute("aria-pressed", Sound.enabled ? "true" : "false");
    soundBtn.addEventListener("click", function () {
      Sound.enabled = !Sound.enabled;
      soundBtn.setAttribute("aria-pressed", Sound.enabled ? "true" : "false");
      Sound.save();
      if (Sound.enabled) { Sound.arm(); Sound.chime(); }
    });
  }
  doc.addEventListener("pointerdown", function () { Sound.arm(); }, { once: true });

  /* ---------- UI State: 3D Room <-> Panel <-> Overview Scroll ---------- */
  var state = {
    mode: "room",
    view: "3d",
    active: null,
    engine: null,
    drops: 0
  };

  var viewModeBtn = $("#viewModeBtn");
  var viewModeLabel = $("#viewModeLabel");
  var loaderEl = $("#loader");

  function hideLoader() {
    if (loaderEl) loaderEl.classList.add("is-done");
  }

  function setViewMode(v) {
    state.view = v;
    body.setAttribute("data-view", v);
    if (viewModeLabel) viewModeLabel.textContent = v === "3d" ? "Overview" : "3D Room";
    if (v === "scroll") {
      closePanel(true);
      if (state.engine && state.engine.setAutoRotate) state.engine.setAutoRotate(false);
    } else if (state.engine && state.engine.resize) {
      state.engine.resize();
    }
  }

  if (viewModeBtn) {
    viewModeBtn.addEventListener("click", function () {
      if (!state.engine && state.view === "scroll") return;
      setViewMode(state.view === "3d" ? "scroll" : "3d");
    });
  }

  function openPanel(id) {
    if (state.view === "scroll") {
      var targetSec = $("#panel-" + id);
      if (targetSec) targetSec.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    var panel = $("#panel-" + id);
    if (!panel) return;
    Sound.arm();
    Sound.chime();

    $$(".panel.is-open").forEach(function (p) { p.classList.remove("is-open"); });
    $$(".dock__btn.is-active").forEach(function (b) { b.classList.remove("is-active"); });
    var dockBtn = $('.dock__btn[data-open="' + id + '"]');
    if (dockBtn) dockBtn.classList.add("is-active");

    state.active = id;
    state.mode = "panel";
    body.setAttribute("data-mode", "panel");

    if (state.engine && state.engine.focus) {
      state.engine.focus(id, function () {
        panel.classList.add("is-open");
        var head = $(".panel__head", panel);
        if (head && head.focus) head.focus({ preventScroll: true });
      });
    } else {
      panel.classList.add("is-open");
    }
    track("open_section_" + id);
  }

  function closePanel(skipCamera) {
    $$(".panel.is-open").forEach(function (p) { p.classList.remove("is-open"); });
    $$(".dock__btn.is-active").forEach(function (b) { b.classList.remove("is-active"); });
    state.active = null;
    state.mode = "room";
    body.setAttribute("data-mode", "room");
    if (!skipCamera && state.engine && state.engine.home) {
      state.engine.home();
    }
  }

  /* Bind all open / go / back triggers */
  $$("[data-open]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openPanel(btn.getAttribute("data-open"));
    });
  });
  $$("[data-go]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      openPanel(btn.getAttribute("data-go"));
    });
  });
  var backBtn = $("#backBtn");
  if (backBtn) backBtn.addEventListener("click", function () { closePanel(false); });

  var brandHome = $("#brandHome");
  if (brandHome) {
    brandHome.addEventListener("click", function (e) {
      if (state.view === "3d") {
        e.preventDefault();
        closePanel(false);
      }
    });
  }

  var resetBtn = $("#resetBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (state.view === "scroll") setViewMode("3d");
      closePanel(true);
      if (state.engine && state.engine.resetView) state.engine.resetView();
    });
  }

  /* Keyboard shortcuts: 1-5 open sections, Esc closes */
  window.addEventListener("keydown", function (e) {
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "Escape" && state.mode === "panel") {
      closePanel(false);
      return;
    }
    if (state.view === "3d" && ["1", "2", "3", "4", "5"].indexOf(e.key) !== -1) {
      var idx = parseInt(e.key, 10) - 1;
      if (SECTIONS[idx]) openPanel(SECTIONS[idx]);
    }
  });

  /* ---------- Gallery Images -> Live 3D Ripple Frame ---------- */
  var galleryImgs = $$("#galleryContainer img");
  galleryImgs.forEach(function (img) {
    img.setAttribute("crossorigin", "anonymous");
    function pushToFrame() {
      if (state.engine && state.engine.rippleImage && img.complete && img.naturalWidth > 0) {
        state.engine.rippleImage(img);
      }
    }
    img.addEventListener("pointerenter", pushToFrame);
    img.addEventListener("click", pushToFrame);
  });

  /* ---------- Quick WhatsApp Message Form ---------- */
  var quickForm = $("#quickMsgForm");
  if (quickForm) {
    quickForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var nameVal = ($("#q-name") && $("#q-name").value.trim()) || "";
      var msgVal = ($("#q-msg") && $("#q-msg").value.trim()) || "";
      if (!nameVal || !msgVal) {
        if (!nameVal && $("#q-name")) $("#q-name").focus();
        else if ($("#q-msg")) $("#q-msg").focus();
        return;
      }
      var waLink = $('a[href*="wa.me"]');
      var waBase = waLink ? waLink.getAttribute("href").split("?")[0] : "";
      if (waBase && waBase.indexOf("{{") === -1) {
        var text = encodeURIComponent("Hello! I'm " + nameVal + ". " + msgVal);
        window.open(waBase + "?text=" + text, "_blank", "noopener");
      }
      if (state.engine && state.engine.celebrate) state.engine.celebrate();
      Sound.chime();
      track("whatsapp_form_submit");
      quickForm.reset();
    });
  }

  /* ---------- Secret Lucky Sprout Interaction ---------- */
  var waterBtn = $("#waterBtn");
  if (waterBtn) {
    waterBtn.addEventListener("click", function () {
      if (state.drops >= 3) return;
      state.drops += 1;
      var meterItems = $$(".sprout-meter li");
      if (meterItems[state.drops - 1]) meterItems[state.drops - 1].classList.add("is-on");
      var cnt = $("#sproutCount");
      if (cnt) cnt.textContent = state.drops + " of 3 drops";
      Sound.hop();
      if (state.engine && state.engine.growSprout) state.engine.growSprout(state.drops);
      if (state.drops === 3) {
        var done = $("#sproutDone");
        if (done) done.hidden = false;
        waterBtn.disabled = true;
        if (state.engine && state.engine.bloomSprout) state.engine.bloomSprout();
        Sound.chime();
      }
    });
  }

  /* ---------- 360-Degree Orbit Bar Controls ---------- */
  var autoRotateBtn = $("#autoRotateBtn");
  var orbitDegEl = $("#orbitDeg");
  var angleChips = $$(".angle-chip");

  if (autoRotateBtn) {
    autoRotateBtn.addEventListener("click", function () {
      if (!state.engine) return;
      var next = autoRotateBtn.getAttribute("aria-pressed") !== "true";
      autoRotateBtn.setAttribute("aria-pressed", next ? "true" : "false");
      state.engine.setAutoRotate(next);
      track("toggle_360_spin");
    });
  }

  angleChips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      if (!state.engine) return;
      var val = chip.getAttribute("data-angle");
      angleChips.forEach(function (c) { c.classList.remove("is-active"); });
      chip.classList.add("is-active");
      if (autoRotateBtn) autoRotateBtn.setAttribute("aria-pressed", "false");
      state.engine.setAutoRotate(false);
      state.engine.snapAngle(val);
      track("snap_angle_" + val);
    });
  });

  /* ---------- Graceful Fallback agar WebGL/CDN fail ho ---------- */
  window.SavLifeDioramaFallback = function () {
    setViewMode("scroll");
    if (viewModeBtn) viewModeBtn.hidden = true;
    if (resetBtn) resetBtn.hidden = true;
    hideLoader();
  };

  /* ---------- Three.js r170 Spatial Diorama Boot ---------- */
  window.SavLifeDioramaBoot = function (THREE) {
    if (!THREE || !THREE.WebGLRenderer) {
      window.SavLifeDioramaFallback("missing");
      return;
    }
    var canvasTest = doc.createElement("canvas");
    if (!(canvasTest.getContext("webgl2") || canvasTest.getContext("webgl"))) {
      window.SavLifeDioramaFallback("webgl");
      return;
    }

    try {
      bootScene(THREE);
      hideLoader();
    } catch (err) {
      console.error("Diorama boot error:", err);
      window.SavLifeDioramaFallback("boot");
    }
  };

  function resolveBrandHex(THREE) {
    try {
      var raw = getComputedStyle(doc.documentElement).getPropertyValue("--brand").trim();
      if (/^#[0-9a-fA-F]{3,6}$/.test(raw)) return new THREE.Color(raw).getHex();
    } catch (e) {}
    return 0x13295E;
  }

  function bootScene(THREE) {
    var V3 = THREE.Vector3;
    var OrbitControls = THREE.OrbitControls;
    var RoundedBoxGeometry = THREE.RoundedBoxGeometry;
    var stage = $("#stage");
    var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

    var brandHex = resolveBrandHex(THREE);
    var COL = {
      white: 0xFFFFFF, ink: 0x0F172A, brand: brandHex,
      blush: 0xFFC3D3, mint: 0xB4E8BD, lav: 0xDEDAFB,
      blushDeep: 0xFF9DBD, mintDeep: 0x7FD498, lavDeep: 0xB9B1F0,
      blushSoft: 0xFFE8EF, lavSoft: 0xF0EEFF,
      butter: 0xFCD34D, gold: 0xF59E0B, sky: 0x9FD8FF,
      wallBack: 0xE2E8F0, slate: 0x334155
    };

    /* Renderer */
    var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0xF8FAFC, 1);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    stage.innerHTML = "";
    stage.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0xF8FAFC);

    var camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 240);

    /* Lighting Rig */
    scene.add(new THREE.HemisphereLight(0xFFFFFF, 0xE2E8F0, 1.35));
    var key = new THREE.DirectionalLight(0xFFFDF8, 1.3);
    key.position.set(7, 13, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 36 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    scene.add(key);

    var fill = new THREE.DirectionalLight(0xE0E7FF, 0.6);
    fill.position.set(-8, 6, -7);
    scene.add(fill);

    var rim = new THREE.DirectionalLight(0xFFE4E6, 0.45);
    rim.position.set(0, 5, -10);
    scene.add(rim);

    /* Helpers */
    var mat = function (color, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: color, roughness: 0.72, metalness: 0 }, o || {})); };
    var shade = function (m) { m.castShadow = true; m.receiveShadow = true; return m; };
    var rbox = function (w, h, d, r, color, o) {
      var geo = RoundedBoxGeometry
        ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) / 2 - 0.002))
        : new THREE.BoxGeometry(w, h, d);
      return shade(new THREE.Mesh(geo, mat(color, o)));
    };
    var sph = function (r, color, o, seg) {
      seg = seg || 24;
      return shade(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat(color, o)));
    };
    var cyl = function (rt, rb, h, color, o, seg) {
      return shade(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 24), mat(color, o)));
    };
    var put = function (m, x, y, z, parent) {
      m.position.set(x, y, z);
      (parent || scene).add(m);
      return m;
    };

    function radialTexture(stops, size) {
      size = size || 256;
      var c = doc.createElement("canvas");
      c.width = c.height = size;
      var g = c.getContext("2d");
      var grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      stops.forEach(function (s) { grd.addColorStop(s[0], s[1]); });
      g.fillStyle = grd; g.fillRect(0, 0, size, size);
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    var floatTex = radialTexture([
      [0, "rgba(15,23,42,0.18)"],
      [0.45, "rgba(99,102,241,0.09)"],
      [1, "rgba(255,255,255,0)"]
    ]);
    var softTex = radialTexture([
      [0, "rgba(255,255,255,1)"],
      [0.35, "rgba(255,255,255,0.45)"],
      [1, "rgba(255,255,255,0)"]
    ], 64);

    /* ---------- Room Shell (360-degree Museum Finish!) ---------- */
    var FLOOR = 0.06;
    var floatShadow = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshBasicMaterial({ map: floatTex, transparent: true, depthWrite: false }));
    floatShadow.rotation.x = -Math.PI / 2;
    floatShadow.position.y = -1.25;
    scene.add(floatShadow);

    /* Base Platform */
    put(rbox(10.8, 0.9, 10.8, 0.3, COL.lavDeep), 0, -0.45, 0);
    /* Checkerboard Floor Tiles */
    for (var ti = -2; ti <= 2; ti++) {
      for (var tj = -2; tj <= 2; tj++) {
        put(rbox(2.06, 0.12, 2.06, 0.05, (ti + tj) % 2 ? COL.lavSoft : 0xFFF5F8), ti * 2.1, 0, tj * 2.1);
      }
    }
    var floorPick = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 10.5), new THREE.MeshBasicMaterial({ visible: false }));
    floorPick.rotation.x = -Math.PI / 2;
    floorPick.position.y = FLOOR;
    floorPick.userData.floor = true;
    scene.add(floorPick);

    /* Inner Walls + Outer 360° Architectural Panels */
    put(rbox(10.8, 5.2, 0.42, 0.18, COL.blush), 0, 2.6, -5.2);
    put(rbox(0.42, 5.2, 10.8, 0.18, COL.mint), -5.2, 2.6, 0);
    /* Baseboard trims inside */
    put(rbox(10.4, 0.3, 0.14, 0.06, COL.white), 0, 0.2, -4.96);
    put(rbox(0.14, 0.3, 10.4, 0.06, COL.white), -4.96, 0.2, 0);
    /* Outer 360° polished backs so room looks premium from EVERY angle */
    put(rbox(10.2, 0.28, 0.12, 0.05, COL.brand), 0, 4.95, -5.45);
    put(rbox(0.12, 0.28, 10.2, 0.05, COL.brand), -5.45, 4.95, 0);
    [-3.1, 0, 3.1].forEach(function (px) {
      put(rbox(2.4, 3.2, 0.1, 0.12, COL.white), px, 2.4, -5.44);
      put(rbox(0.1, 3.2, 2.4, 0.12, COL.white), -5.44, 2.4, px);
    });
    put(rbox(0.55, 5.25, 0.55, 0.18, COL.white), -5.22, 2.6, -5.22);

    /* Floating ambient clouds for 360° depth */
    var ambient = [];
    function makeCloud(x, y, z, s, c) {
      var g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
      [[0, 0, 0, 0.55], [0.55, -0.08, 0, 0.4], [-0.55, -0.1, 0, 0.38], [0.2, 0.32, 0, 0.38]].forEach(function (b) {
        var m = new THREE.Mesh(new THREE.SphereGeometry(b[3], 18, 14), mat(c, { emissive: 0xFFFFFF, emissiveIntensity: 0.12, roughness: 0.95 }));
        m.position.set(b[0], b[1], b[2]); m.scale.y = 0.85; g.add(m);
      });
      scene.add(g);
      ambient.push({ g: g, baseY: y, seed: Math.random() * 6 });
    }
    makeCloud(-2.4, 0.5, 7.6, 1.0, 0xEAE7FF);
    makeCloud(6.8, 3.6, -4.8, 0.95, 0xFFE8EF);
    makeCloud(-7.2, 2.8, -4.2, 0.9, 0xE0F2FE);

    /* Left Wall Window */
    put(rbox(0.16, 2.0, 2.4, 0.1, COL.white), -4.94, 2.95, -2.3);
    put(rbox(0.08, 1.7, 2.1, 0.04, COL.sky, { emissive: 0xCFEAFF, emissiveIntensity: 0.55 }), -4.88, 2.95, -2.3);
    put(rbox(0.1, 1.7, 0.08, 0.03, COL.white), -4.84, 2.95, -2.3);
    put(rbox(0.1, 0.08, 2.1, 0.03, COL.white), -4.84, 2.95, -2.3);

    /* Bead Garland on back wall */
    var beadCols = [COL.brand, COL.butter, COL.mintDeep, COL.blushDeep, COL.sky, COL.white];
    for (var bi = 0; bi < 17; bi++) {
      var bx = -4.4 + bi * 0.55;
      var by = 4.55 - 0.3 * Math.sin((bi / 16) * Math.PI);
      put(sph(0.1, beadCols[bi % 6], null, 14), bx, by, -4.92);
    }

    /* Center Rug */
    put(cyl(2.25, 2.25, 0.025, COL.blushSoft, null, 48), 0.1, 0.07, 0.45).castShadow = false;
    var rugEdge = put(new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.045, 10, 64), mat(COL.brand)), 0.1, 0.08, 0.45);
    rugEdge.rotation.x = Math.PI / 2;

    /* Bean Bag */
    var bean = put(sph(0.75, COL.lavDeep), -3.4, 0.46, -0.9);
    bean.scale.set(1, 0.56, 1);

    /* ---------- 5 Clickable Section Objects + Secret Sprout ---------- */
    var sections = {};
    function makeSection(id, group, anchor) {
      group.userData.section = id;
      group.userData.anchor = anchor;
      group.userData.hover = { x: 0, v: 0, target: 0 };
      group.userData.baseScale = group.scale.clone();
      sections[id] = group;
    }

    /* 01 TV (About & Story) */
    var tv = new THREE.Group();
    tv.position.set(-2.0, FLOOR, -4.1);
    scene.add(tv);
    put(rbox(2.3, 0.72, 1.05, 0.22, COL.lavDeep), 0, 0.46, 0, tv);
    put(rbox(2.0, 1.5, 0.95, 0.3, COL.blush), 0, 1.58, 0, tv);
    put(rbox(1.68, 1.18, 0.1, 0.12, COL.white), 0, 1.64, 0.44, tv);
    /* Antennae */
    [[-0.3, 0.45, COL.mintDeep], [0.3, -0.45, COL.brand]].forEach(function (a) {
      var piv = new THREE.Group(); piv.position.set(a[0], 2.3, 0); piv.rotation.z = a[1]; tv.add(piv);
      put(cyl(0.025, 0.025, 0.75, COL.ink, null, 8), 0, 0.38, 0, piv);
      put(sph(0.085, a[2], { emissive: a[2], emissiveIntensity: 0.4 }, 14), 0, 0.78, 0, piv);
    });
    var scCanvas = doc.createElement("canvas");
    scCanvas.width = 512; scCanvas.height = 348;
    var sg = scCanvas.getContext("2d");
    var screenTex = new THREE.CanvasTexture(scCanvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    function drawTvScreen(t) {
      var grd = sg.createLinearGradient(0, 0, 512, 348);
      grd.addColorStop(0, "#E0E7FF");
      grd.addColorStop(0.5, "#FCE7F3");
      grd.addColorStop(1, "#DCFCE7");
      sg.fillStyle = grd; sg.fillRect(0, 0, 512, 348);
      sg.fillStyle = "#0F172A";
      sg.beginPath(); sg.roundRect(24, 24, 120, 38, 19); sg.fill();
      sg.fillStyle = "#FFFFFF";
      sg.font = "800 18px sans-serif";
      sg.fillText("LIVE 360°", 42, 49);
      /* Cute blinking mascot face */
      var blink = (t % 3.4) < 0.14 ? 0.15 : 1;
      sg.fillStyle = "rgba(255,255,255,0.75)";
      sg.beginPath(); sg.arc(256, 185, 92, 0, Math.PI * 2); sg.fill();
      sg.fillStyle = "#0F172A";
      sg.beginPath(); sg.ellipse(222, 174, 12, 18 * blink, 0, 0, Math.PI * 2); sg.fill();
      sg.beginPath(); sg.ellipse(290, 174, 12, 18 * blink, 0, 0, Math.PI * 2); sg.fill();
      sg.fillStyle = "#FF8FB3";
      sg.beginPath(); sg.ellipse(192, 202, 18, 10, 0, 0, Math.PI * 2); sg.fill();
      sg.beginPath(); sg.ellipse(320, 202, 18, 10, 0, 0, Math.PI * 2); sg.fill();
      sg.strokeStyle = "#0F172A"; sg.lineWidth = 5; sg.lineCap = "round";
      sg.beginPath(); sg.arc(256, 198, 18, 0.2, Math.PI - 0.2); sg.stroke();
      screenTex.needsUpdate = true;
    }
    drawTvScreen(0);
    var screen = put(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.02), new THREE.MeshBasicMaterial({ map: screenTex })), 0, 1.64, 0.5, tv);
    var tvHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xFFC2D2, transparent: true, opacity: 0.45, depthWrite: false }));
    tvHalo.scale.set(4, 3, 1); tvHalo.position.set(0, 1.64, -0.5); tv.add(tvHalo);
    makeSection("hero", tv, new V3(0, 2.75, 0.3));

    /* 02 Floating Ripple Frame (Work Gallery) */
    var frame = new THREE.Group();
    frame.position.set(-4.3, 2.75, 1.55);
    frame.rotation.y = Math.PI / 2;
    scene.add(frame);
    put(rbox(2.5, 1.9, 0.18, 0.14, COL.lavDeep), 0, 0, 0, frame);
    put(rbox(2.28, 1.68, 0.2, 0.1, COL.white), 0, 0, 0.01, frame);
    var rippleU = {
      uTime: { value: 0 },
      uStart: { value: -10 },
      uTex: { value: null },
      uHasTex: { value: 0 }
    };
    var rippleMat = new THREE.ShaderMaterial({
      uniforms: rippleU,
      vertexShader: [
        "uniform float uTime; uniform float uStart; varying vec2 vUv; varying float vW;",
        "void main(){",
        "  vUv = uv; vec3 p = position;",
        "  float dt = max(uTime - uStart, 0.0);",
        "  float d = length(uv - 0.5);",
        "  float w = sin(d * 28.0 - dt * 14.0) * exp(-dt * 1.4) * 0.08;",
        "  float idle = sin(uv.x * 4.5 + uTime * 1.1) * cos(uv.y * 3.5 + uTime * 0.8) * 0.018;",
        "  p.z += w + idle; vW = w + idle;",
        "  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);",
        "}"
      ].join("\n"),
      fragmentShader: [
        "uniform sampler2D uTex; uniform float uHasTex; varying vec2 vUv; varying float vW;",
        "void main(){",
        "  vec3 base = mix(vec3(0.89,0.91,0.99), vec3(1.0,0.82,0.88), vUv.x);",
        "  base = mix(base, vec3(0.78,0.94,0.84), vUv.y * 0.65);",
        "  vec3 texCol = texture2D(uTex, clamp(vUv + vW * 0.2, 0.01, 0.99)).rgb;",
        "  vec3 col = mix(base, texCol, uHasTex) + vW * 0.16;",
        "  gl_FragColor = vec4(col, 1.0);",
        "}"
      ].join("\n")
    });
    var picture = put(new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4, 48, 34), rippleMat), 0, 0, 0.22, frame);
    makeSection("gallery", frame, new V3(0, 1.25, 0));

    /* 03 Mint Cabinet (Services & Offerings) */
    var cab = new THREE.Group();
    cab.position.set(2.3, FLOOR, -4.2);
    scene.add(cab);
    put(rbox(2.3, 2.4, 1.2, 0.2, COL.mint), 0, 1.3, 0, cab);
    var drawers = [COL.blush, COL.lav, COL.white, COL.blush].map(function (c, i) {
      var g = new THREE.Group();
      g.position.set(0, 2.12 - i * 0.54, 0.52);
      cab.add(g);
      put(rbox(1.96, 0.44, 0.14, 0.08, c), 0, 0, 0.08, g);
      put(sph(0.07, COL.brand, null, 14), 0, 0, 0.18, g);
      return g;
    });
    /* Cozy desk lamp on top of cabinet */
    put(cyl(0.06, 0.15, 0.26, COL.white, null, 16), 0.55, 2.63, 0, cab);
    put(sph(0.26, COL.butter, { emissive: COL.butter, emissiveIntensity: 0.65 }, 20), 0.55, 2.95, 0, cab);
    makeSection("cabinet", cab, new V3(0, 3.25, 0.3));

    /* 04 NEW 5th CLICKABLE OBJECT: Glowing 5-Star Review Trophy Pedestal */
    var revStand = new THREE.Group();
    revStand.position.set(3.55, FLOOR, -0.55);
    scene.add(revStand);
    put(cyl(0.68, 0.78, 0.18, COL.brand, null, 32), 0, 0.09, 0, revStand);
    put(cyl(0.46, 0.54, 1.15, COL.white, { roughness: 0.35, metalness: 0.08 }, 32), 0, 0.72, 0, revStand);
    put(cyl(0.58, 0.52, 0.14, COL.butter, { roughness: 0.25, metalness: 0.45 }, 32), 0, 1.35, 0, revStand);
    /* Extruded 3D 5-Pointed Golden Star Crystal */
    var starShape = new THREE.Shape();
    for (var si = 0; si < 10; si++) {
      var sa = (si / 10) * Math.PI * 2 + Math.PI / 2;
      var sr = si % 2 ? 0.22 : 0.48;
      if (si === 0) starShape.moveTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
      else starShape.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
    }
    starShape.closePath();
    var starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.16, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 3
    });
    starGeo.center();
    var starMesh = shade(new THREE.Mesh(starGeo, mat(COL.gold, { emissive: COL.gold, emissiveIntensity: 0.38, roughness: 0.22, metalness: 0.55 })));
    starMesh.position.set(0, 2.02, 0);
    revStand.add(starMesh);
    var starRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.028, 12, 48), mat(COL.brand, { emissive: COL.brand, emissiveIntensity: 0.35 }));
    starRing.position.set(0, 2.02, 0);
    starRing.rotation.x = Math.PI / 2.6;
    revStand.add(starRing);
    var starHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xFDE68A, transparent: true, opacity: 0.55, depthWrite: false }));
    starHalo.scale.set(2.4, 2.4, 1); starHalo.position.set(0, 2.02, 0); revStand.add(starHalo);
    makeSection("reviews", revStand, new V3(0, 2.8, 0));

    /* 05 Mailbox (Contact, Address, Map & Save Contact) */
    var mail = new THREE.Group();
    mail.position.set(3.75, FLOOR, 2.9);
    mail.rotation.y = Math.PI / 4;
    scene.add(mail);
    put(cyl(0.34, 0.4, 0.12, COL.butter), 0, 0.06, 0, mail);
    put(cyl(0.09, 0.09, 1.1, COL.brand, null, 16), 0, 0.66, 0, mail);
    put(rbox(1.0, 0.95, 1.2, 0.42, COL.blush), 0, 1.62, 0, mail);
    put(rbox(0.5, 0.05, 0.1, 0.025, COL.ink), 0, 2.075, 0.1, mail);
    var flag = new THREE.Group();
    flag.position.set(0.53, 1.5, 0.15);
    mail.add(flag);
    put(rbox(0.05, 0.6, 0.05, 0.02, COL.white), 0, 0.3, 0, flag);
    put(rbox(0.04, 0.24, 0.34, 0.04, COL.mintDeep), 0, 0.48, -0.17, flag);
    flag.rotation.x = -1.4;
    makeSection("mail", mail, new V3(0, 2.38, 0));

    /* Hidden Secret Sprout Plant */
    var plant = new THREE.Group();
    plant.position.set(-3.9, 0, 3.8);
    scene.add(plant);
    put(cyl(0.38, 0.3, 0.62, COL.blush), 0, 0.37, 0, plant);
    var stem = put(cyl(0.032, 0.04, 0.85, COL.mintDeep, null, 12), 0, 1.1, 0, plant);
    var bloom = put(sph(0.16, COL.butter, { emissive: COL.butter, emissiveIntensity: 0.4 }, 16), 0, 1.55, 0, plant);
    bloom.scale.setScalar(0.7);
    makeSection("secret", plant, new V3(0, 1.8, 0));

    /* ---------- Mochi the Friendly Bunny ---------- */
    var bunny = new THREE.Group();
    scene.add(bunny);
    var bodyM = put(sph(0.42, COL.white), 0, 0.44, 0, bunny); bodyM.scale.set(1, 0.9, 0.95);
    var head = new THREE.Group(); head.position.set(0, 0.88, 0.06); bunny.add(head);
    put(sph(0.34, COL.white), 0, 0, 0, head);
    [-0.14, 0.14].forEach(function (ex) {
      var ear = put(cyl(0.065, 0.085, 0.46, COL.white, null, 14), ex, 0.4, -0.02, head);
      ear.rotation.z = ex < 0 ? 0.18 : -0.18;
      put(sph(0.042, COL.ink, null, 12), ex * 0.9, 0.02, 0.31, head);
    });
    bunny.traverse(function (o) { if (o.isMesh) o.userData.bunny = true; });
    var bun = { pos: new V3(0.2, 0, 0.8), target: null, jumpY: 0, jumpV: 0, face: 0.6 };
    bunny.position.set(bun.pos.x, FLOOR, bun.pos.z);

    /* ---------- Obstacles & Spots ---------- */
    var OBST = [
      { x: -2.0, z: -4.1, r: 1.35 },
      { x: 2.3, z: -4.2, r: 1.45 },
      { x: 3.55, z: -0.55, r: 0.92 },
      { x: 3.75, z: 2.9, r: 0.78 },
      { x: -3.9, z: 3.8, r: 0.65 },
      { x: -3.4, z: -0.9, r: 0.92 }
    ];
    var SPOTS = {
      hero: { x: -2.0, z: -2.35, face: Math.PI },
      gallery: { x: -2.9, z: 1.55, face: -Math.PI / 2 },
      cabinet: { x: 2.3, z: -2.45, face: Math.PI },
      reviews: { x: 2.15, z: -0.55, face: Math.PI / 2 },
      mail: { x: 2.85, z: 3.65, face: Math.PI / 4 },
      secret: { x: -3.1, z: 2.9, face: 0.85 }
    };

    function resolvePos(p) {
      p.x = clamp(p.x, -4.5, 4.5);
      p.z = clamp(p.z, -4.5, 4.5);
      OBST.forEach(function (o) {
        var dx = p.x - o.x, dz = p.z - o.z;
        var d = Math.hypot(dx, dz), min = o.r + 0.32;
        if (d < min) {
          var k = min / (d || 0.001);
          p.x = o.x + dx * k; p.z = o.z + dz * k;
        }
      });
      return p;
    }

    function walkTo(x, z, face) {
      bun.target = resolvePos(new V3(x, 0, z));
      if (face != null) bun.face = face;
    }

    /* ---------- Full 360-Degree OrbitControls ---------- */
    var HOME_T = new V3(0, 1.0, -0.2);
    var HOME_DIR = new V3(1, 0.72, 1).normalize();
    function homeDist() {
      var tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      return Math.max(17.5, (camera.aspect < 0.9 ? 13.5 : 15.2) / (2 * tanH * camera.aspect), 11.2 / (2 * tanH));
    }
    var homePose = function () {
      return { pos: HOME_T.clone().addScaledVector(HOME_DIR, homeDist()), tgt: HOME_T.clone() };
    };

    var controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.rotateSpeed = 0.62;
    controls.zoomSpeed = 0.65;
    /* FULL 360° HORIZONTAL ORBIT + WIDE VERTICAL RANGE */
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = 1.44;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.65;

    /* Pause auto-rotate cleanly if user drags/touches */
    controls.addEventListener("start", function () {
      if (controls.autoRotate) {
        controls.autoRotate = false;
        if (autoRotateBtn) autoRotateBtn.setAttribute("aria-pressed", "false");
      }
    });

    function setLimits() {
      var d = homeDist();
      controls.minDistance = d * 0.45;
      controls.maxDistance = d * 1.45;
    }
    setLimits();
    var hp = homePose();
    camera.position.copy(hp.pos);
    controls.target.copy(hp.tgt);
    controls.update();

    /* Camera flight helper */
    var fl = { active: false, start: 0, dur: 0.95, fromP: new V3(), fromT: new V3(), toP: new V3(), toT: new V3(), mid: null, midDone: false };
    function fly(dest, dur, mid) {
      fl.active = true;
      fl.start = performance.now();
      fl.dur = reducedMotion ? 0.2 : dur;
      fl.fromP.copy(camera.position);
      fl.fromT.copy(controls.target);
      fl.toP.copy(dest.pos);
      fl.toT.copy(dest.tgt);
      fl.mid = mid || null;
      fl.midDone = false;
      controls.enabled = false;
    }

    function focusPose(id) {
      if (id === "hero") return { pos: new V3(-2.0, 2.2, 2.6), tgt: new V3(-2.0, 1.6, -4.1) };
      if (id === "gallery") return { pos: new V3(1.8, 2.9, 1.55), tgt: new V3(-4.3, 2.75, 1.55) };
      if (id === "cabinet") return { pos: new V3(2.3, 2.6, 2.4), tgt: new V3(2.3, 1.6, -4.2) };
      if (id === "reviews") return { pos: new V3(0.4, 2.5, 3.1), tgt: new V3(3.55, 1.85, -0.55) };
      if (id === "secret") return { pos: new V3(-0.9, 2.3, 1.4), tgt: new V3(-3.9, 1.1, 3.8) };
      return { pos: new V3(0.5, 2.5, 6.2), tgt: new V3(3.75, 1.6, 2.9) };
    }

    /* ---------- Raycasting (Click 5 objects / bunny / floor) ---------- */
    var ray = new THREE.Raycaster();
    var ndc = new THREE.Vector2();
    var pickables = [floorPick];
    Object.keys(sections).forEach(function (k) {
      sections[k].traverse(function (o) { if (o.isMesh) pickables.push(o); });
    });
    bunny.traverse(function (o) { if (o.isMesh) pickables.push(o); });

    function sectionOf(o) {
      while (o) {
        if (o.userData && o.userData.section) return o.userData.section;
        o = o.parent;
      }
      return null;
    }

    var down = null;
    renderer.domElement.addEventListener("pointerdown", function (e) {
      down = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    renderer.domElement.addEventListener("pointerup", function (e) {
      if (!down || state.view !== "3d" || state.mode !== "room" || fl.active) { down = null; return; }
      var moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      var dt = performance.now() - down.t;
      down = null;
      if (moved > 8 || dt > 500) return;

      ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      var hit = ray.intersectObjects(pickables, false)[0];
      if (!hit) return;

      var sec = sectionOf(hit.object);
      if (sec) {
        openPanel(sec);
      } else if (hit.object.userData.bunny) {
        bun.jumpV = 4.2;
        Sound.hop();
      } else if (hit.object.userData.floor) {
        walkTo(hit.point.x, hit.point.z);
        Sound.tap();
      }
    });

    /* Hotspot Projection */
    var hotspotEls = {};
    $$("[data-hotspot]").forEach(function (el) {
      hotspotEls[el.getAttribute("data-hotspot")] = el;
    });
    function updateHotspots() {
      Object.keys(hotspotEls).forEach(function (id) {
        var el = hotspotEls[id];
        var g = sections[id];
        if (!g || state.view !== "3d" || state.mode !== "room") {
          el.classList.add("is-hidden");
          return;
        }
        var p = g.localToWorld(g.userData.anchor.clone()).project(camera);
        if (p.z > 1) { el.classList.add("is-hidden"); return; }
        el.classList.remove("is-hidden");
        el.style.transform = "translate(" + ((p.x * 0.5 + 0.5) * window.innerWidth).toFixed(1) + "px," + ((-p.y * 0.5 + 0.5) * window.innerHeight).toFixed(1) + "px) translate(-50%,-100%)";
      });
    }

    /* ---------- Resize ---------- */
    window.addEventListener("resize", function () {
      var w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      setLimits();
    });

    /* ---------- Exported Engine API ---------- */
    state.engine = {
      focus: function (id, onReveal) {
        var s = SPOTS[id];
        if (s) walkTo(s.x, s.z, s.face);
        fly(focusPose(id), 0.9, onReveal);
      },
      home: function () {
        fly(homePose(), 0.9, null);
      },
      resetView: function () {
        controls.autoRotate = false;
        if (autoRotateBtn) autoRotateBtn.setAttribute("aria-pressed", "false");
        fly(homePose(), 0.85, null);
      },
      setAutoRotate: function (on) {
        controls.autoRotate = !!on;
      },
      snapAngle: function (val) {
        var d = homeDist();
        if (val === "top") {
          fly({ pos: new V3(0.01, d * 0.98, 0.5), tgt: HOME_T.clone() }, 0.85);
          return;
        }
        var rad = THREE.MathUtils.degToRad(parseFloat(val) || 45);
        var horiz = d * 0.82;
        var pos = new V3(HOME_T.x + Math.sin(rad) * horiz, HOME_T.y + d * 0.48, HOME_T.z + Math.cos(rad) * horiz);
        fly({ pos: pos, tgt: HOME_T.clone() }, 0.85);
      },
      rippleImage: function (imgEl) {
        var tex = new THREE.Texture(imgEl);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        rippleU.uTex.value = tex;
        rippleU.uHasTex.value = 1;
        rippleU.uStart.value = clockT;
      },
      celebrate: function () {
        bun.jumpV = 4.6;
        flag.rotation.x = 0;
        setTimeout(function () { flag.rotation.x = -1.4; }, 2600);
      },
      growSprout: function (stage) {
        stem.scale.y = 1 + stage * 0.35;
        bloom.position.y = 1.55 + stage * 0.18;
        bloom.scale.setScalar(0.75 + stage * 0.2);
        bun.jumpV = 3.2;
      },
      bloomSprout: function () {
        bloom.scale.setScalar(1.85);
        bun.jumpV = 4.8;
      },
      resize: function () {
        renderer.setSize(window.innerWidth, window.innerHeight);
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        setLimits();
      }
    };

    /* ---------- Animation Loop ---------- */
    var clockT = 0, lastNow = performance.now(), lastTvDraw = -1;
    function tick(now) {
      requestAnimationFrame(tick);
      var dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;
      clockT += dt;

      /* Camera flight tween */
      if (fl.active) {
        var u = clamp((now - fl.start) / (fl.dur * 1000), 0, 1);
        var e = ease(u);
        camera.position.lerpVectors(fl.fromP, fl.toP, e);
        controls.target.lerpVectors(fl.fromT, fl.toT, e);
        if (!fl.midDone && u >= 0.45 && fl.mid) { fl.midDone = true; fl.mid(); }
        if (u >= 1) { fl.active = false; controls.enabled = state.mode === "room"; }
      } else {
        controls.update();
      }

      /* Live 360° degree indicator */
      if (orbitDegEl && state.view === "3d" && state.mode === "room") {
        var az = THREE.MathUtils.radToDeg(controls.getAzimuthalAngle());
        var deg = Math.round(((az % 360) + 360) % 360);
        orbitDegEl.textContent = deg + "°";
      }

      /* Mochi Bunny movement & bounce */
      if (bun.target) {
        var dx = bun.target.x - bun.pos.x, dz = bun.target.z - bun.pos.z;
        var dist = Math.hypot(dx, dz);
        if (dist < 0.08) bun.target = null;
        else {
          var step = Math.min(dist, dt * 2.4);
          bun.pos.x += (dx / dist) * step;
          bun.pos.z += (dz / dist) * step;
          bun.face = Math.atan2(dx, dz);
          bunny.position.y = FLOOR + Math.abs(Math.sin(clockT * 10)) * 0.08;
        }
      }
      if (bun.jumpV !== 0 || bun.jumpY > 0) {
        bun.jumpV -= 12 * dt;
        bun.jumpY += bun.jumpV * dt;
        if (bun.jumpY <= 0) { bun.jumpY = 0; bun.jumpV = 0; }
      }
      bunny.position.x = bun.pos.x;
      bunny.position.z = bun.pos.z;
      if (!bun.target) bunny.position.y = FLOOR + bun.jumpY;
      bunny.rotation.y += (bun.face - bunny.rotation.y) * Math.min(1, dt * 7);

      /* Animate 5th Object: Glowing 5-Star Crystal & Orbit Ring */
      starMesh.rotation.y += dt * 0.85;
      starMesh.position.y = 2.02 + Math.sin(clockT * 2.2) * 0.08;
      starRing.rotation.z += dt * 0.65;
      starHalo.material.opacity = 0.42 + Math.sin(clockT * 2.5) * 0.14;

      /* Subtle floating clouds */
      ambient.forEach(function (a) {
        a.g.position.y = a.baseY + Math.sin(clockT * 0.7 + a.seed) * 0.16;
      });

      /* Ripple frame uniform + TV blinking screen */
      rippleU.uTime.value = clockT;
      if (clockT - lastTvDraw > 0.18) { drawTvScreen(clockT); lastTvDraw = clockT; }

      /* Subtle drawer peek when cabinet panel is open */
      drawers.forEach(function (d, i) {
        var targetZ = state.active === "cabinet" ? 0.68 + (i % 2) * 0.1 : 0.52;
        d.position.z += (targetZ - d.position.z) * Math.min(1, dt * 6);
      });

      updateHotspots();
      renderer.render(scene, camera);
    }
    requestAnimationFrame(tick);
  }
})();
