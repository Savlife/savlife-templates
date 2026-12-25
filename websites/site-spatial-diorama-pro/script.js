/* =====================================================================
   SavLife Pro Template: Spatial Diorama 3D Pro — script.js
   Features: Day/Night (Moon+Stars) · 4 Pets (Rabbit/Cat/Dog/Mouse)
             4 Dynamic 360° Auto-Hiding Walls w/ Windows, Bookrack & Plants
             5 Clickable 3D Objects · Full Mobile Support · SavLifeTrack
   ===================================================================== */
(function () {
  "use strict";

  var doc = document;
  var body = doc.body;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };

  var SECTIONS = ["hero", "gallery", "cabinet", "reviews", "mail"];
  var SOUND_KEY = "savlife-diorama-sound";
  var THEME_KEY = "savlife-diorama-theme";
  var PET_KEY = "savlife-diorama-pet";
  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var reducedMotion = !!(mq && mq.matches);
  if (mq && mq.addEventListener) {
    mq.addEventListener("change", function () { reducedMotion = mq.matches; });
  }

  /* ---------- Footer Year ---------- */
  var yrEl = $("#yrNow");
  if (yrEl) yrEl.textContent = String(new Date().getFullYear());

  /* ---------- Safe Analytics Hook (SavLifeTrack) ---------- */
  function track(eventName) {
    try {
      if (typeof window.SavLifeTrack === "function") window.SavLifeTrack(eventName);
    } catch (e) {}
  }

  doc.addEventListener("click", function (e) {
    var link = e.target && e.target.closest ? e.target.closest("a") : null;
    if (!link) return;
    var href = (link.getAttribute("href") || "").toLowerCase();
    var custom = link.getAttribute("data-track");
    if (href.indexOf("tel:") === 0) track(custom || "call_click");
    else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) track(custom || "whatsapp_click");
    else if (custom) track(custom);
  });

  /* ---------- Graceful Empty-State Handling & Image Fallback ---------- */
  function isEffectivelyEmpty(el) {
    if (!el) return true;
    var raw = el.innerHTML.replace(/\{\{[A-Z0-9_]+\}\}/g, "").replace(/<!--[\s\S]*?-->/g, "").trim();
    return raw.length === 0;
  }
  function applyEmptyStates() {
    [
      { box: "#servicesContainer", empty: "#servicesEmpty" },
      { box: "#galleryContainer", empty: "#galleryEmpty" },
      { box: "#reviewsContainer", empty: "#reviewsEmpty" }
    ].forEach(function (c) {
      var box = $(c.box), empty = $(c.empty);
      if (!box || !empty) return;
      var imgs = $$("img", box);
      imgs.forEach(function (img) {
        img.addEventListener("error", function () {
          img.style.display = "none";
          if (!imgs.some(function (i) { return i.style.display !== "none"; })) {
            box.hidden = true; empty.hidden = false;
          }
        });
      });
      if (isEffectivelyEmpty(box)) { box.hidden = true; empty.hidden = false; }
    });
  }
  applyEmptyStates();

  /* ---------- Subtle Web Audio ---------- */
  var Sound = {
    ctx: null, enabled: true, stepIdx: 0,
    load: function () { try { if (localStorage.getItem(SOUND_KEY) === "off") this.enabled = false; } catch (e) {} },
    save: function () { try { localStorage.setItem(SOUND_KEY, this.enabled ? "on" : "off"); } catch (e) {} },
    arm: function () {
      if (!this.enabled) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) { try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; } }
      if (this.ctx.state === "suspended" && this.ctx.resume) this.ctx.resume().catch(function () {});
    },
    tone: function (freq, dur, vol, type, delay) {
      if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
      var t = this.ctx.currentTime + (delay || 0);
      var o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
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
    },
    pop: function () {
      this.tone(587.33, 0.12, 0.06, "sine", 0);
      this.tone(880, 0.18, 0.05, "triangle", 0.05);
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

  /* ---------- UI State ---------- */
  var state = {
    mode: "room", view: "3d", active: null, engine: null, drops: 0,
    theme: "day", pet: "rabbit"
  };
  try {
    var savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "night" || savedTheme === "day") state.theme = savedTheme;
    var savedPet = localStorage.getItem(PET_KEY);
    if (["rabbit", "cat", "dog", "mouse"].indexOf(savedPet) !== -1) state.pet = savedPet;
  } catch (e) {}

  body.setAttribute("data-theme", state.theme);
  var themeBtn = $("#themeBtn");
  if (themeBtn) {
    themeBtn.setAttribute("aria-pressed", state.theme === "night" ? "true" : "false");
    themeBtn.addEventListener("click", function () {
      state.theme = state.theme === "day" ? "night" : "day";
      body.setAttribute("data-theme", state.theme);
      themeBtn.setAttribute("aria-pressed", state.theme === "night" ? "true" : "false");
      try { localStorage.setItem(THEME_KEY, state.theme); } catch (e) {}
      Sound.arm(); Sound.chime();
      if (state.engine && state.engine.setTheme) state.engine.setTheme(state.theme);
      track("theme_" + state.theme);
    });
  }

  /* Character Picker */
  var petChips = $$(".pet-chip");
  function syncPetUI() {
    petChips.forEach(function (c) {
      var on = c.getAttribute("data-pet") === state.pet;
      c.classList.toggle("is-active", on);
      c.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }
  syncPetUI();
  petChips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var p = chip.getAttribute("data-pet");
      if (!p) return;
      state.pet = p;
      syncPetUI();
      try { localStorage.setItem(PET_KEY, p); } catch (e) {}
      Sound.arm(); Sound.pop();
      if (state.engine && state.engine.setPet) state.engine.setPet(p);
      track("pet_" + p);
    });
  });

  var viewModeBtn = $("#viewModeBtn");
  var viewModeLabel = $("#viewModeLabel");
  var loaderEl = $("#loader");
  function hideLoader() { if (loaderEl) loaderEl.classList.add("is-done"); }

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
      var sec = $("#panel-" + id);
      if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    var panel = $("#panel-" + id);
    if (!panel) return;
    Sound.arm(); Sound.chime();
    $$(".panel.is-open").forEach(function (p) { p.classList.remove("is-open"); });
    $$(".dock__btn.is-active").forEach(function (b) { b.classList.remove("is-active"); });
    var dockBtn = $('.dock__btn[data-open="' + id + '"]');
    if (dockBtn) dockBtn.classList.add("is-active");
    state.active = id; state.mode = "panel"; body.setAttribute("data-mode", "panel");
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
    state.active = null; state.mode = "room"; body.setAttribute("data-mode", "room");
    if (!skipCamera && state.engine && state.engine.home) state.engine.home();
  }

  $$("[data-open]").forEach(function (btn) { btn.addEventListener("click", function () { openPanel(btn.getAttribute("data-open")); }); });
  $$("[data-go]").forEach(function (btn) { btn.addEventListener("click", function () { openPanel(btn.getAttribute("data-go")); }); });
  var backBtn = $("#backBtn");
  if (backBtn) backBtn.addEventListener("click", function () { closePanel(false); });
  var brandHome = $("#brandHome");
  if (brandHome) brandHome.addEventListener("click", function (e) { if (state.view === "3d") { e.preventDefault(); closePanel(false); } });
  var resetBtn = $("#resetBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (state.view === "scroll") setViewMode("3d");
      closePanel(true);
      if (state.engine && state.engine.resetView) state.engine.resetView();
    });
  }

  window.addEventListener("keydown", function (e) {
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "Escape" && state.mode === "panel") { closePanel(false); return; }
    if (state.view === "3d" && ["1", "2", "3", "4", "5"].indexOf(e.key) !== -1) {
      var idx = parseInt(e.key, 10) - 1;
      if (SECTIONS[idx]) openPanel(SECTIONS[idx]);
    }
  });

  /* Gallery images -> live WebGL ripple frame */
  $$("#galleryContainer img").forEach(function (img) {
    img.setAttribute("crossorigin", "anonymous");
    function push() {
      if (state.engine && state.engine.rippleImage && img.complete && img.naturalWidth > 0) {
        state.engine.rippleImage(img);
      }
    }
    img.addEventListener("pointerenter", push);
    img.addEventListener("click", push);
  });

  /* Quick WhatsApp Message Form */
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
        window.open(waBase + "?text=" + encodeURIComponent("Hello! I'm " + nameVal + ". " + msgVal), "_blank", "noopener");
      }
      if (state.engine && state.engine.celebrate) state.engine.celebrate();
      Sound.chime(); track("whatsapp_form_submit"); quickForm.reset();
    });
  }

  /* Secret Lucky Sprout */
  var waterBtn = $("#waterBtn");
  if (waterBtn) {
    waterBtn.addEventListener("click", function () {
      if (state.drops >= 3) return;
      state.drops += 1;
      var items = $$(".sprout-meter li");
      if (items[state.drops - 1]) items[state.drops - 1].classList.add("is-on");
      var cnt = $("#sproutCount");
      if (cnt) cnt.textContent = state.drops + " of 3 drops";
      Sound.hop();
      if (state.engine && state.engine.growSprout) state.engine.growSprout(state.drops);
      if (state.drops === 3) {
        var done = $("#sproutDone"); if (done) done.hidden = false;
        waterBtn.disabled = true;
        if (state.engine && state.engine.bloomSprout) state.engine.bloomSprout();
        Sound.chime();
      }
    });
  }

  /* 360-Degree Orbit Bar */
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

  /* Graceful Fallback */
  window.SavLifeDioramaFallback = function () {
    setViewMode("scroll");
    if (viewModeBtn) viewModeBtn.hidden = true;
    if (resetBtn) resetBtn.hidden = true;
    hideLoader();
  };

  /* ---------- Three.js r170 Spatial Diorama Engine ---------- */
  window.SavLifeDioramaBoot = function (THREE) {
    if (!THREE || !THREE.WebGLRenderer) { window.SavLifeDioramaFallback("missing"); return; }
    var cTest = doc.createElement("canvas");
    if (!(cTest.getContext("webgl2") || cTest.getContext("webgl"))) { window.SavLifeDioramaFallback("webgl"); return; }
    try { bootScene(THREE); hideLoader(); }
    catch (err) { console.error("Diorama boot error:", err); window.SavLifeDioramaFallback("boot"); }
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
      blushDeep: 0xFF9DBD, mintDeep: 0x62C887, lavDeep: 0xB9B1F0,
      blushSoft: 0xFFE8EF, lavSoft: 0xF0EEFF,
      butter: 0xFCD34D, gold: 0xF59E0B, sky: 0x9FD8FF,
      wood: 0xD9A77A, woodDark: 0xB07D52, cream: 0xFFF7ED,
      terracotta: 0xE07A5F, leafDark: 0x2F855A, leaf: 0x48BB78
    };

    var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    stage.innerHTML = "";
    stage.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var dayBg = new THREE.Color(0xF1F5FF);
    var nightBg = new THREE.Color(0x090E1D);
    scene.background = dayBg.clone();

    var camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 260);

    /* ---------- Dynamic Day / Night Lighting Rig ---------- */
    var hemi = new THREE.HemisphereLight(0xFFFFFF, 0xE2E8F0, 1.35);
    scene.add(hemi);
    var keyLight = new THREE.DirectionalLight(0xFFFDF8, 1.3);
    keyLight.position.set(7, 13, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    Object.assign(keyLight.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 36 });
    keyLight.shadow.bias = -0.0004; keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    var fillLight = new THREE.DirectionalLight(0xE0E7FF, 0.55);
    fillLight.position.set(-8, 6, -7);
    scene.add(fillLight);

    var rimLight = new THREE.DirectionalLight(0xFFE4E6, 0.45);
    rimLight.position.set(0, 5, -10);
    scene.add(rimLight);

    /* Night warm interior point lights (lamp, TV, trophy) */
    var lampLight = new THREE.PointLight(0xFCD34D, 0.4, 9, 1.5);
    lampLight.position.set(2.8, 3.2, -3.8);
    scene.add(lampLight);

    var tvLight = new THREE.PointLight(0xFBCFE8, 0.35, 8, 1.6);
    tvLight.position.set(-2.0, 1.8, -2.8);
    scene.add(tvLight);

    var trophyLight = new THREE.PointLight(0xFDE68A, 0.3, 6, 1.6);
    trophyLight.position.set(3.55, 2.3, -0.55);
    scene.add(trophyLight);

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
      seg = seg || 22;
      return shade(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat(color, o)));
    };
    var cyl = function (rt, rb, h, color, o, seg) {
      return shade(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 20), mat(color, o)));
    };
    var put = function (m, x, y, z, parent) {
      m.position.set(x, y, z);
      (parent || scene).add(m);
      return m;
    };

    function radialTexture(stops, size) {
      size = size || 256;
      var c = doc.createElement("canvas"); c.width = c.height = size;
      var g = c.getContext("2d");
      var grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      stops.forEach(function (s) { grd.addColorStop(s[0], s[1]); });
      g.fillStyle = grd; g.fillRect(0, 0, size, size);
      var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      return t;
    }
    var floatTex = radialTexture([[0, "rgba(15,23,42,0.22)"], [0.45, "rgba(99,102,241,0.1)"], [1, "rgba(255,255,255,0)"]]);
    var softTex = radialTexture([[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.45)"], [1, "rgba(255,255,255,0)"]], 64);

    /* ---------- Sky Elements: Clouds (Day) + Crescent Moon & Twinkling Stars (Night) ---------- */
    var cloudsGroup = new THREE.Group();
    scene.add(cloudsGroup);
    var clouds = [];
    function makeCloud(x, y, z, s, c) {
      var g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
      [[0, 0, 0, 0.55], [0.55, -0.08, 0, 0.4], [-0.55, -0.1, 0, 0.38], [0.2, 0.32, 0, 0.38]].forEach(function (b) {
        var m = new THREE.Mesh(new THREE.SphereGeometry(b[3], 16, 12), mat(c, { emissive: 0xFFFFFF, emissiveIntensity: 0.14, roughness: 0.95 }));
        m.position.set(b[0], b[1], b[2]); m.scale.y = 0.85; g.add(m);
      });
      cloudsGroup.add(g);
      clouds.push({ g: g, baseY: y, seed: Math.random() * 6 });
    }
    makeCloud(-2.4, 0.9, 8.2, 1.0, 0xEAE7FF);
    makeCloud(7.2, 4.0, -5.2, 1.0, 0xFFE8EF);
    makeCloud(-7.6, 3.2, -4.6, 0.92, 0xE0F2FE);
    makeCloud(7.0, 2.2, 6.2, 0.82, 0xFFFFFF);

    /* Night Sky Group: Crescent Moon + Twinkling 3D Starfield */
    var nightSky = new THREE.Group();
    nightSky.visible = false;
    scene.add(nightSky);

    /* Glowing 3D Crescent Moon */
    var moonGroup = new THREE.Group();
    moonGroup.position.set(-7.5, 8.2, -10.5);
    nightSky.add(moonGroup);
    var moonShape = new THREE.Shape();
    moonShape.absarc(0, 0, 1.55, Math.PI * 0.18, Math.PI * 1.82, false);
    moonShape.absarc(0.65, 0.28, 1.32, Math.PI * 1.65, Math.PI * 0.32, true);
    var moonGeo = new THREE.ExtrudeGeometry(moonShape, { depth: 0.28, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 4 });
    moonGeo.center();
    var moonMesh = new THREE.Mesh(moonGeo, new THREE.MeshBasicMaterial({ color: 0xFEF3C7 }));
    moonGroup.add(moonMesh);
    var moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xFDE68A, transparent: true, opacity: 0.65, depthWrite: false }));
    moonHalo.scale.set(7.5, 7.5, 1);
    moonGroup.add(moonHalo);

    /* Twinkling 3D Starfield (180 stars distributed in 360° sphere around room!) */
    var starCount = 180;
    var starPos = new Float32Array(starCount * 3);
    for (var sIdx = 0; sIdx < starCount; sIdx++) {
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos(2 * Math.random() - 1);
      var rad = 18 + Math.random() * 14;
      starPos[sIdx * 3] = rad * Math.sin(phi) * Math.cos(theta);
      starPos[sIdx * 3 + 1] = Math.abs(rad * Math.cos(phi)) - 1.5;
      starPos[sIdx * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }
    var starPointsGeo = new THREE.BufferGeometry();
    starPointsGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    var starPointsMat = new THREE.PointsMaterial({
      color: 0xFFFFFF, size: 0.55, map: softTex, transparent: true, opacity: 0.95, depthWrite: false
    });
    var starField = new THREE.Points(starPointsGeo, starPointsMat);
    nightSky.add(starField);

    /* Window panes reference array so Day/Night swaps their sky color! */
    var windowGlassMats = [];
    var sconceMats = [];

    /* ---------- Room Floor Platform ---------- */
    var FLOOR = 0.06;
    var floatShadow = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), new THREE.MeshBasicMaterial({ map: floatTex, transparent: true, depthWrite: false }));
    floatShadow.rotation.x = -Math.PI / 2; floatShadow.position.y = -1.25;
    scene.add(floatShadow);

    put(rbox(10.8, 0.9, 10.8, 0.3, COL.lavDeep), 0, -0.45, 0);
    for (var ti = -2; ti <= 2; ti++) {
      for (var tj = -2; tj <= 2; tj++) {
        put(rbox(2.06, 0.12, 2.06, 0.05, (ti + tj) % 2 ? COL.lavSoft : 0xFFF5F8), ti * 2.1, 0, tj * 2.1);
      }
    }
    var floorPick = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 10.5), new THREE.MeshBasicMaterial({ visible: false }));
    floorPick.rotation.x = -Math.PI / 2; floorPick.position.y = FLOOR; floorPick.userData.floor = true;
    scene.add(floorPick);

    /* Center Rug */
    put(cyl(2.2, 2.2, 0.025, COL.blushSoft, null, 48), 0.1, 0.07, 0.45).castShadow = false;
    var rugEdge = put(new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.045, 10, 64), mat(COL.brand)), 0.1, 0.08, 0.45);
    rugEdge.rotation.x = Math.PI / 2;

    /* Helper: Mini Potted Plant */
    function addMiniPlant(parent, x, y, z, scale) {
      var p = new THREE.Group(); p.position.set(x, y, z); p.scale.setScalar(scale || 1); parent.add(p);
      put(cyl(0.18, 0.14, 0.26, COL.terracotta, null, 16), 0, 0.13, 0, p);
      for (var i = 0; i < 5; i++) {
        var a = (i / 5) * Math.PI * 2;
        var leaf = put(sph(0.11, i % 2 ? COL.leaf : COL.leafDark, null, 12), Math.cos(a) * 0.1, 0.34, Math.sin(a) * 0.1, p);
        leaf.scale.set(0.7, 1.5, 0.65);
        leaf.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
      }
      return p;
    }

    /* Helper: Glowing Window (Day sky ↔ Night starry indigo!) */
    function addWindow(parent, x, y, z, w, h, rotY) {
      var wg = new THREE.Group(); wg.position.set(x, y, z); wg.rotation.y = rotY || 0; parent.add(wg);
      put(rbox(w + 0.3, h + 0.3, 0.18, 0.1, COL.white), 0, 0, 0, wg);
      var gm = new THREE.MeshStandardMaterial({ color: COL.sky, emissive: 0xCFEAFF, emissiveIntensity: 0.6, roughness: 0.2 });
      windowGlassMats.push(gm);
      put(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), gm), 0, 0, 0.04, wg);
      /* Mullions */
      put(rbox(w, 0.08, 0.14, 0.02, COL.white), 0, 0, 0.05, wg);
      put(rbox(0.08, h, 0.14, 0.02, COL.white), 0, 0, 0.05, wg);
      /* Window Sill + Tiny Plant */
      put(rbox(w + 0.55, 0.12, 0.44, 0.05, COL.white), 0, -h / 2 - 0.15, 0.16, wg);
      addMiniPlant(wg, w * 0.28, -h / 2 - 0.09, 0.2, 0.85);
      return wg;
    }

    /* Helper: Tall Bookrack packed with colorful books */
    function addBookrack(parent, x, y, z, rotY) {
      var br = new THREE.Group(); br.position.set(x, y, z); br.rotation.y = rotY || 0; parent.add(br);
      put(rbox(2.1, 3.0, 0.58, 0.1, COL.wood), 0, 1.5, 0, br);
      put(rbox(1.9, 2.75, 0.48, 0.05, COL.cream), 0, 1.5, 0.08, br);
      var bookCols = [COL.brand, COL.blushDeep, COL.mintDeep, COL.butter, COL.secondary || 0x2887C8, COL.terracotta, COL.lavDeep];
      [0.45, 1.25, 2.05].forEach(function (sy, row) {
        put(rbox(1.92, 0.08, 0.54, 0.02, COL.woodDark), 0, sy, 0.06, br);
        var bx = -0.72;
        for (var k = 0; k < 6; k++) {
          var bh = 0.42 + ((k * 7 + row * 3) % 4) * 0.07;
          var bw = 0.16 + (k % 2) * 0.04;
          var bk = put(rbox(bw, bh, 0.36, 0.025, bookCols[(k + row * 2) % bookCols.length]), bx, sy + 0.04 + bh / 2, 0.1, br);
          if (k === 5 && row === 1) bk.rotation.z = -0.22;
          bx += bw + 0.045;
        }
      });
      /* Top plant & trailing vine */
      addMiniPlant(br, -0.5, 3.0, 0.05, 1.05);
      put(sph(0.18, COL.gold, { emissive: COL.gold, emissiveIntensity: 0.2 }, 16), 0.5, 3.18, 0.05, br);
      return br;
    }

    /* Helper: Warm Wall Sconce Lamp */
    function addSconce(parent, x, y, z, rotY) {
      var sc = new THREE.Group(); sc.position.set(x, y, z); sc.rotation.y = rotY || 0; parent.add(sc);
      put(cyl(0.12, 0.12, 0.06, COL.brand, null, 14), 0, 0, 0, sc).rotation.x = Math.PI / 2;
      var sm = new THREE.MeshStandardMaterial({ color: COL.butter, emissive: COL.butter, emissiveIntensity: 0.55, roughness: 0.2 });
      sconceMats.push(sm);
      put(new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), sm), 0, 0.08, 0.16, sc);
      return sc;
    }

    /* ---------- ALL 4 WALLS WITH SMART 360° AUTO-CUTAWAY ---------- */
    /* Normal vectors point OUTWARD from the room center */
    var walls = [];
    function createWall(name, normal) {
      var g = new THREE.Group();
      scene.add(g);
      var entry = { name: name, g: g, normal: normal, vis: 1 };
      walls.push(entry);
      return g;
    }

    /* NORTH WALL (-Z) */
    var wallN = createWall("north", new V3(0, 0, -1));
    put(rbox(10.8, 5.2, 0.36, 0.16, COL.blush), 0, 2.6, -5.2, wallN);
    put(rbox(10.4, 0.3, 0.14, 0.06, COL.white), 0, 0.2, -4.98, wallN);
    put(rbox(10.6, 0.18, 0.42, 0.06, COL.white), 0, 5.15, -5.2, wallN);
    /* Bead garland */
    var beadCols = [COL.brand, COL.butter, COL.mintDeep, COL.blushDeep, COL.sky, COL.white];
    for (var bi = 0; bi < 17; bi++) {
      put(sph(0.1, beadCols[bi % 6], null, 12), -4.4 + bi * 0.55, 4.55 - 0.3 * Math.sin((bi / 16) * Math.PI), -4.92, wallN);
    }
    /* Floating shelf with mini books & plant above TV */
    put(rbox(2.5, 0.12, 0.46, 0.04, COL.white), -2.0, 3.72, -4.82, wallN);
    [[-2.85, 0.42, COL.mintDeep], [-2.65, 0.5, COL.brand], [-2.45, 0.36, COL.butter], [-2.25, 0.44, COL.blushDeep]].forEach(function (b) {
      put(rbox(0.15, b[1], 0.32, 0.03, b[2]), b[0], 3.78 + b[1] / 2, -4.82, wallN);
    });
    addMiniPlant(wallN, -1.25, 3.78, -4.82, 0.85);
    addSconce(wallN, 0.2, 3.6, -4.95, 0);

    /* WEST WALL (-X) */
    var wallW = createWall("west", new V3(-1, 0, 0));
    put(rbox(0.36, 5.2, 10.8, 0.16, COL.mint), -5.2, 2.6, 0, wallW);
    put(rbox(0.14, 0.3, 10.4, 0.06, COL.white), -4.98, 0.2, 0, wallW);
    put(rbox(0.42, 0.18, 10.6, 0.06, COL.white), -5.2, 5.15, 0, wallW);
    addWindow(wallW, -4.98, 2.95, -2.15, 2.2, 1.85, Math.PI / 2);
    addSconce(wallW, -4.96, 3.5, 3.65, Math.PI / 2);

    /* EAST WALL (+X) — Tall Bookrack + Plant + Window */
    var wallE = createWall("east", new V3(1, 0, 0));
    put(rbox(0.36, 5.2, 10.8, 0.16, COL.lav), 5.2, 2.6, 0, wallE);
    put(rbox(0.14, 0.3, 10.4, 0.06, COL.white), 4.98, 0.2, 0, wallE);
    put(rbox(0.42, 0.18, 10.6, 0.06, COL.white), 5.2, 5.15, 0, wallE);
    addBookrack(wallE, 4.72, FLOOR, -2.4, -Math.PI / 2);
    addWindow(wallE, 4.98, 2.95, 1.9, 1.95, 1.75, -Math.PI / 2);
    addSconce(wallE, 4.96, 3.65, -0.35, -Math.PI / 2);

    /* SOUTH WALL (+Z) — Cute Window + Shelf w/ Plants + Mini Art */
    var wallS = createWall("south", new V3(0, 0, 1));
    put(rbox(10.8, 5.2, 0.36, 0.16, 0xFFE4E6), 0, 2.6, 5.2, wallS);
    put(rbox(10.4, 0.3, 0.14, 0.06, COL.white), 0, 0.2, 4.98, wallS);
    put(rbox(10.6, 0.18, 0.42, 0.06, COL.white), 0, 5.15, 5.2, wallS);
    addWindow(wallS, -1.8, 2.9, 4.98, 2.25, 1.85, Math.PI);
    /* Shelf with potted plants & mini frame */
    put(rbox(2.6, 0.12, 0.48, 0.04, COL.white), 2.1, 2.75, 4.82, wallS);
    addMiniPlant(wallS, 1.35, 2.81, 4.82, 0.95);
    addMiniPlant(wallS, 2.85, 2.81, 4.82, 0.85);
    put(rbox(0.85, 0.65, 0.08, 0.04, COL.brand), 2.1, 3.22, 4.94, wallS);
    put(rbox(0.7, 0.5, 0.09, 0.02, COL.butter), 2.1, 3.22, 4.93, wallS);
    addSconce(wallS, 0.2, 3.55, 4.96, Math.PI);

    /* ---------- 5 Clickable Section Objects + Secret Sprout ---------- */
    var sections = {};
    function makeSection(id, group, anchor) {
      group.userData.section = id;
      group.userData.anchor = anchor;
      sections[id] = group;
    }

    /* 01 TV (About & Story) */
    var tv = new THREE.Group(); tv.position.set(-2.0, FLOOR, -4.05); scene.add(tv);
    put(rbox(2.3, 0.72, 1.05, 0.22, COL.lavDeep), 0, 0.46, 0, tv);
    put(rbox(2.0, 1.5, 0.95, 0.3, COL.blush), 0, 1.58, 0, tv);
    put(rbox(1.68, 1.18, 0.1, 0.12, COL.white), 0, 1.64, 0.44, tv);
    [[-0.3, 0.45, COL.mintDeep], [0.3, -0.45, COL.brand]].forEach(function (a) {
      var piv = new THREE.Group(); piv.position.set(a[0], 2.3, 0); piv.rotation.z = a[1]; tv.add(piv);
      put(cyl(0.025, 0.025, 0.75, COL.ink, null, 8), 0, 0.38, 0, piv);
      put(sph(0.085, a[2], { emissive: a[2], emissiveIntensity: 0.4 }, 14), 0, 0.78, 0, piv);
    });
    var scCanvas = doc.createElement("canvas"); scCanvas.width = 512; scCanvas.height = 348;
    var sg = scCanvas.getContext("2d");
    var screenTex = new THREE.CanvasTexture(scCanvas); screenTex.colorSpace = THREE.SRGBColorSpace;
    function drawTvScreen(t) {
      var grd = sg.createLinearGradient(0, 0, 512, 348);
      if (state.theme === "night") {
        grd.addColorStop(0, "#1E1B4B"); grd.addColorStop(0.55, "#4C1D95"); grd.addColorStop(1, "#0F172A");
      } else {
        grd.addColorStop(0, "#E0E7FF"); grd.addColorStop(0.5, "#FCE7F3"); grd.addColorStop(1, "#DCFCE7");
      }
      sg.fillStyle = grd; sg.fillRect(0, 0, 512, 348);
      sg.fillStyle = state.theme === "night" ? "#FCD34D" : "#0F172A";
      sg.beginPath(); sg.roundRect(24, 24, 128, 38, 19); sg.fill();
      sg.fillStyle = state.theme === "night" ? "#0F172A" : "#FFFFFF";
      sg.font = "800 18px sans-serif";
      sg.fillText(state.theme === "night" ? "NIGHT 360°" : "LIVE 360°", 38, 49);
      var blink = (t % 3.4) < 0.14 ? 0.15 : 1;
      sg.fillStyle = state.theme === "night" ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.8)";
      sg.beginPath(); sg.arc(256, 185, 86, 0, Math.PI * 2); sg.fill();
      sg.fillStyle = "#0F172A";
      sg.beginPath(); sg.ellipse(224, 174, 12, 18 * blink, 0, 0, Math.PI * 2); sg.fill();
      sg.beginPath(); sg.ellipse(288, 174, 12, 18 * blink, 0, 0, Math.PI * 2); sg.fill();
      sg.fillStyle = "#FF8FB3";
      sg.beginPath(); sg.ellipse(196, 202, 17, 9, 0, 0, Math.PI * 2); sg.fill();
      sg.beginPath(); sg.ellipse(316, 202, 17, 9, 0, 0, Math.PI * 2); sg.fill();
      sg.strokeStyle = "#0F172A"; sg.lineWidth = 5; sg.lineCap = "round";
      sg.beginPath(); sg.arc(256, 198, 18, 0.2, Math.PI - 0.2); sg.stroke();
      screenTex.needsUpdate = true;
    }
    drawTvScreen(0);
    put(new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.02), new THREE.MeshBasicMaterial({ map: screenTex })), 0, 1.64, 0.5, tv);
    makeSection("hero", tv, new V3(0, 2.75, 0.3));

    /* 02 Floating Ripple Frame (Gallery) — mounted on West Wall group so it hides cleanly! */
    var frame = new THREE.Group();
    frame.position.set(-4.88, 2.75, 1.4);
    frame.rotation.y = Math.PI / 2;
    wallW.add(frame);
    put(rbox(2.5, 1.9, 0.18, 0.14, COL.lavDeep), 0, 0, 0, frame);
    put(rbox(2.28, 1.68, 0.2, 0.1, COL.white), 0, 0, 0.01, frame);
    var rippleU = { uTime: { value: 0 }, uStart: { value: -10 }, uTex: { value: null }, uHasTex: { value: 0 } };
    var rippleMat = new THREE.ShaderMaterial({
      uniforms: rippleU,
      vertexShader: "uniform float uTime; uniform float uStart; varying vec2 vUv; varying float vW; void main(){ vUv=uv; vec3 p=position; float dt=max(uTime-uStart,0.0); float d=length(uv-0.5); float w=sin(d*28.0-dt*14.0)*exp(-dt*1.4)*0.08; float idle=sin(uv.x*4.5+uTime*1.1)*cos(uv.y*3.5+uTime*0.8)*0.018; p.z+=w+idle; vW=w+idle; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }",
      fragmentShader: "uniform sampler2D uTex; uniform float uHasTex; varying vec2 vUv; varying float vW; void main(){ vec3 base=mix(vec3(0.89,0.91,0.99),vec3(1.0,0.82,0.88),vUv.x); base=mix(base,vec3(0.78,0.94,0.84),vUv.y*0.65); vec3 texCol=texture2D(uTex,clamp(vUv+vW*0.2,0.01,0.99)).rgb; gl_FragColor=vec4(mix(base,texCol,uHasTex)+vW*0.16,1.0); }"
    });
    put(new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.4, 42, 30), rippleMat), 0, 0, 0.22, frame);
    makeSection("gallery", frame, new V3(0, 1.25, 0));

    /* 03 Mint Cabinet (Services) */
    var cab = new THREE.Group(); cab.position.set(2.3, FLOOR, -4.1); scene.add(cab);
    put(rbox(2.3, 2.4, 1.2, 0.2, COL.mint), 0, 1.3, 0, cab);
    var drawers = [COL.blush, COL.lav, COL.white, COL.blush].map(function (c, i) {
      var g = new THREE.Group(); g.position.set(0, 2.12 - i * 0.54, 0.52); cab.add(g);
      put(rbox(1.96, 0.44, 0.14, 0.08, c), 0, 0, 0.08, g);
      put(sph(0.07, COL.brand, null, 14), 0, 0, 0.18, g);
      return g;
    });
    put(cyl(0.06, 0.15, 0.26, COL.white, null, 16), 0.55, 2.63, 0, cab);
    var lampBulbMat = new THREE.MeshStandardMaterial({ color: COL.butter, emissive: COL.butter, emissiveIntensity: 0.7, roughness: 0.2 });
    put(new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), lampBulbMat), 0.55, 2.95, 0, cab);
    makeSection("cabinet", cab, new V3(0, 3.25, 0.3));

    /* 04 5-Star Review Trophy Pedestal (5th clickable object!) */
    var revStand = new THREE.Group(); revStand.position.set(3.4, FLOOR, -0.35); scene.add(revStand);
    put(cyl(0.68, 0.78, 0.18, COL.brand, null, 32), 0, 0.09, 0, revStand);
    put(cyl(0.46, 0.54, 1.15, COL.white, { roughness: 0.35, metalness: 0.08 }, 32), 0, 0.72, 0, revStand);
    put(cyl(0.58, 0.52, 0.14, COL.butter, { roughness: 0.25, metalness: 0.45 }, 32), 0, 1.35, 0, revStand);
    var starShape = new THREE.Shape();
    for (var si = 0; si < 10; si++) {
      var sa = (si / 10) * Math.PI * 2 + Math.PI / 2;
      var sr = si % 2 ? 0.22 : 0.48;
      if (si === 0) starShape.moveTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
      else starShape.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
    }
    starShape.closePath();
    var starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 3 });
    starGeo.center();
    var starMesh = shade(new THREE.Mesh(starGeo, mat(COL.gold, { emissive: COL.gold, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.55 })));
    starMesh.position.set(0, 2.02, 0); revStand.add(starMesh);
    var starRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.028, 12, 48), mat(COL.brand, { emissive: COL.brand, emissiveIntensity: 0.4 }));
    starRing.position.set(0, 2.02, 0); starRing.rotation.x = Math.PI / 2.6; revStand.add(starRing);
    var starHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xFDE68A, transparent: true, opacity: 0.55, depthWrite: false }));
    starHalo.scale.set(2.5, 2.5, 1); starHalo.position.set(0, 2.02, 0); revStand.add(starHalo);
    makeSection("reviews", revStand, new V3(0, 2.8, 0));

    /* 05 Mailbox (Contact & Map) */
    var mail = new THREE.Group(); mail.position.set(3.55, FLOOR, 2.85); mail.rotation.y = Math.PI / 4; scene.add(mail);
    put(cyl(0.34, 0.4, 0.12, COL.butter), 0, 0.06, 0, mail);
    put(cyl(0.09, 0.09, 1.1, COL.brand, null, 16), 0, 0.66, 0, mail);
    put(rbox(1.0, 0.95, 1.2, 0.42, COL.blush), 0, 1.62, 0, mail);
    put(rbox(0.5, 0.05, 0.1, 0.025, COL.ink), 0, 2.075, 0.1, mail);
    var flag = new THREE.Group(); flag.position.set(0.53, 1.5, 0.15); mail.add(flag);
    put(rbox(0.05, 0.6, 0.05, 0.02, COL.white), 0, 0.3, 0, flag);
    put(rbox(0.04, 0.24, 0.34, 0.04, COL.mintDeep), 0, 0.48, -0.17, flag);
    flag.rotation.x = -1.4;
    makeSection("mail", mail, new V3(0, 2.38, 0));

    /* Secret Lucky Sprout Plant */
    var plant = new THREE.Group(); plant.position.set(-3.75, 0, 3.65); scene.add(plant);
    put(cyl(0.38, 0.3, 0.62, COL.blush), 0, 0.37, 0, plant);
    var stem = put(cyl(0.032, 0.04, 0.85, COL.mintDeep, null, 12), 0, 1.1, 0, plant);
    var bloom = put(sph(0.16, COL.butter, { emissive: COL.butter, emissiveIntensity: 0.4 }, 16), 0, 1.55, 0, plant);
    bloom.scale.setScalar(0.7);
    makeSection("secret", plant, new V3(0, 1.8, 0));

    /* Bean bag */
    put(sph(0.74, COL.lavDeep), -3.25, 0.46, -0.9).scale.set(1, 0.56, 1);

    /* ---------- 4 Detailed Cute Mascot Characters (Rabbit / Cat / Dog / Mouse) ---------- */
    var petRoot = new THREE.Group();
    scene.add(petRoot);
    var petMeshes = {};
    var petTails = {};
    var petEars = {};
    var petEyes = {};

    function addCuteFace(head, noseColor, cheekColor, hasWhiskers) {
      var eyeGroup = new THREE.Group();
      head.add(eyeGroup);
      [-0.14, 0.14].forEach(function (ex) {
        put(sph(0.055, COL.ink, null, 14), ex, 0.03, 0.33, eyeGroup);
        put(sph(0.02, COL.white, { emissive: 0xFFFFFF, emissiveIntensity: 0.6 }, 10), ex + 0.018, 0.052, 0.375, eyeGroup);
        var cheek = put(sph(0.055, cheekColor, null, 12), ex * 1.55, -0.05, 0.3, head);
        cheek.scale.set(1.2, 0.7, 0.4);
      });
      put(sph(0.042, noseColor, null, 12), 0, -0.03, 0.365, head).scale.set(1.2, 0.85, 0.8);
      if (hasWhiskers) {
        [-1, 1].forEach(function (side) {
          [-0.02, -0.07].forEach(function (wy, idx) {
            var w = put(cyl(0.008, 0.008, 0.22, COL.ink, null, 6), side * 0.24, wy, 0.3, head);
            w.rotation.z = Math.PI / 2 + side * (idx === 0 ? 0.12 : -0.14);
          });
        });
      }
      return eyeGroup;
    }

    function addPaws(g, color) {
      [[-0.17, 0.1], [0.17, 0.1], [-0.15, -0.12], [0.15, -0.12]].forEach(function (p) {
        put(sph(0.11, color, null, 14), p[0], 0.09, p[1], g).scale.set(1, 0.7, 1.25);
      });
    }

    /* 1. RABBIT (Mochi) */
    (function () {
      var g = new THREE.Group();
      put(sph(0.42, COL.white), 0, 0.42, 0, g).scale.set(1, 0.92, 0.96);
      addPaws(g, COL.white);
      var h = new THREE.Group(); h.position.set(0, 0.86, 0.05); g.add(h);
      put(sph(0.37, COL.white), 0, 0, 0, h);
      petEyes.rabbit = addCuteFace(h, COL.blushDeep, COL.blush, false);
      var earG = new THREE.Group(); h.add(earG);
      [-0.15, 0.15].forEach(function (ex) {
        var e = put(cyl(0.075, 0.1, 0.56, COL.white, null, 16), ex, 0.46, -0.02, earG);
        e.rotation.z = ex < 0 ? 0.16 : -0.16;
        var inner = put(cyl(0.038, 0.055, 0.42, COL.blush, null, 12), ex, 0.44, 0.05, earG);
        inner.rotation.z = ex < 0 ? 0.16 : -0.16;
      });
      petEars.rabbit = earG;
      var tail = put(sph(0.15, COL.white, null, 14), 0, 0.28, -0.4, g);
      petTails.rabbit = tail;
      petMeshes.rabbit = g; petRoot.add(g);
    })();

    /* 2. CAT (Neko) */
    (function () {
      var g = new THREE.Group();
      var fur = 0xFCD9B6;
      put(sph(0.4, fur), 0, 0.4, 0, g).scale.set(0.95, 0.9, 1.05);
      addPaws(g, fur);
      /* Cute Brand Collar + Golden Bell */
      var collar = put(new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 10, 28), mat(COL.brand)), 0, 0.66, 0.02, g);
      collar.rotation.x = Math.PI / 2;
      put(sph(0.065, COL.gold, { metalness: 0.5, roughness: 0.2 }, 14), 0, 0.6, 0.3, g);
      var h = new THREE.Group(); h.position.set(0, 0.88, 0.06); g.add(h);
      put(sph(0.36, fur), 0, 0, 0, h).scale.set(1.06, 0.95, 0.96);
      petEyes.cat = addCuteFace(h, COL.blushDeep, COL.blush, true);
      var earG = new THREE.Group(); h.add(earG);
      [-0.22, 0.22].forEach(function (ex) {
        var cone = put(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 14), mat(fur)), ex, 0.31, -0.02, earG);
        cone.rotation.z = ex < 0 ? 0.26 : -0.26;
        var ic = put(new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 12), mat(COL.blush)), ex, 0.29, 0.045, earG);
        ic.rotation.z = ex < 0 ? 0.26 : -0.26;
      });
      petEars.cat = earG;
      var tail = new THREE.Group(); tail.position.set(0, 0.34, -0.38); g.add(tail);
      var ts = put(cyl(0.055, 0.065, 0.55, 0xE5A978, null, 12), 0, 0.25, -0.08, tail);
      ts.rotation.x = -0.5;
      petTails.cat = tail;
      petMeshes.cat = g; petRoot.add(g);
    })();

    /* 3. DOG (Biscuit) */
    (function () {
      var g = new THREE.Group();
      var fur = 0xE6B980, earCol = 0x9C6644;
      put(sph(0.42, fur), 0, 0.42, 0, g).scale.set(0.98, 0.88, 1.08);
      addPaws(g, fur);
      var collar = put(new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.05, 10, 28), mat(0xDC2626)), 0, 0.66, 0.02, g);
      collar.rotation.x = Math.PI / 2;
      var h = new THREE.Group(); h.position.set(0, 0.88, 0.08); g.add(h);
      put(sph(0.37, fur), 0, 0, 0, h);
      /* Cute Snout */
      put(sph(0.16, 0xFFF3E0, null, 16), 0, -0.08, 0.28, h).scale.set(1.25, 0.85, 0.85);
      petEyes.dog = addCuteFace(h, COL.ink, COL.blush, false);
      var earG = new THREE.Group(); h.add(earG);
      [-0.36, 0.36].forEach(function (ex) {
        var e = put(sph(0.16, earCol, null, 16), ex, 0.04, -0.04, earG);
        e.scale.set(0.55, 1.55, 0.85);
        e.rotation.z = ex < 0 ? 0.35 : -0.35;
      });
      petEars.dog = earG;
      var tail = new THREE.Group(); tail.position.set(0, 0.36, -0.4); g.add(tail);
      var ts = put(cyl(0.06, 0.08, 0.42, earCol, null, 12), 0, 0.18, -0.12, tail);
      ts.rotation.x = -0.6;
      petTails.dog = tail;
      petMeshes.dog = g; petRoot.add(g);
    })();

    /* 4. MOUSE (Pip) */
    (function () {
      var g = new THREE.Group();
      var fur = 0xCBD5E1;
      put(sph(0.36, fur), 0, 0.36, 0, g).scale.set(0.95, 0.88, 1.0);
      addPaws(g, COL.blush);
      var h = new THREE.Group(); h.position.set(0, 0.78, 0.06); g.add(h);
      put(sph(0.34, fur), 0, 0, 0, h);
      petEyes.mouse = addCuteFace(h, COL.blushDeep, COL.blush, true);
      /* Big iconic round ears */
      var earG = new THREE.Group(); h.add(earG);
      [-0.28, 0.28].forEach(function (ex) {
        put(sph(0.21, fur, null, 18), ex, 0.27, -0.04, earG).scale.set(1, 1, 0.38);
        put(sph(0.135, COL.blush, null, 16), ex, 0.27, 0.02, earG).scale.set(1, 1, 0.35);
      });
      petEars.mouse = earG;
      var tail = new THREE.Group(); tail.position.set(0, 0.22, -0.34); g.add(tail);
      var tc = put(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.026, 8, 24, Math.PI * 1.3), mat(COL.blushDeep)), 0, 0.05, -0.15, tail);
      tc.rotation.y = Math.PI / 2;
      petTails.mouse = tail;
      petMeshes.mouse = g; petRoot.add(g);
    })();

    function showActivePet(name) {
      Object.keys(petMeshes).forEach(function (k) { petMeshes[k].visible = (k === name); });
    }
    showActivePet(state.pet);

    var bun = { pos: new V3(0.2, 0, 0.8), target: null, jumpY: 0, jumpV: 0, face: 0.6 };
    petRoot.position.set(bun.pos.x, FLOOR, bun.pos.z);

    /* ---------- Obstacles & Spots ---------- */
    var OBST = [
      { x: -2.0, z: -4.05, r: 1.35 }, { x: 2.3, z: -4.1, r: 1.45 },
      { x: 3.4, z: -0.35, r: 0.92 }, { x: 3.55, z: 2.85, r: 0.78 },
      { x: -3.75, z: 3.65, r: 0.65 }, { x: -3.25, z: -0.9, r: 0.92 },
      { x: 4.5, z: -2.4, r: 0.95 }
    ];
    var SPOTS = {
      hero: { x: -2.0, z: -2.35, face: Math.PI },
      gallery: { x: -2.8, z: 1.4, face: -Math.PI / 2 },
      cabinet: { x: 2.3, z: -2.4, face: Math.PI },
      reviews: { x: 2.0, z: -0.35, face: Math.PI / 2 },
      mail: { x: 2.65, z: 3.55, face: Math.PI / 4 },
      secret: { x: -3.0, z: 2.8, face: 0.85 }
    };
    function resolvePos(p) {
      p.x = clamp(p.x, -4.3, 4.3); p.z = clamp(p.z, -4.3, 4.3);
      OBST.forEach(function (o) {
        var dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + 0.34;
        if (d < min) { var k = min / (d || 0.001); p.x = o.x + dx * k; p.z = o.z + dz * k; }
      });
      return p;
    }
    function walkTo(x, z, face) { bun.target = resolvePos(new V3(x, 0, z)); if (face != null) bun.face = face; }

    /* ---------- Full 360° OrbitControls ---------- */
    var HOME_T = new V3(0, 1.05, 0);
    var HOME_DIR = new V3(1, 0.72, 1).normalize();
    function homeDist() {
      var tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      return Math.max(18.0, (camera.aspect < 0.9 ? 14.0 : 15.6) / (2 * tanH * camera.aspect), 11.4 / (2 * tanH));
    }
    var homePose = function () { return { pos: HOME_T.clone().addScaledVector(HOME_DIR, homeDist()), tgt: HOME_T.clone() }; };

    var controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.enablePan = false; controls.rotateSpeed = 0.62; controls.zoomSpeed = 0.65;
    controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = 0.25; controls.maxPolarAngle = 1.44;
    controls.autoRotate = false; controls.autoRotateSpeed = 1.5;
    controls.addEventListener("start", function () {
      if (controls.autoRotate) {
        controls.autoRotate = false;
        if (autoRotateBtn) autoRotateBtn.setAttribute("aria-pressed", "false");
      }
    });
    function setLimits() { var d = homeDist(); controls.minDistance = d * 0.45; controls.maxDistance = d * 1.45; }
    setLimits();
    var hp = homePose(); camera.position.copy(hp.pos); controls.target.copy(hp.tgt); controls.update();

    /* Apply initial Day/Night theme to 3D scene */
    function applySceneTheme(t) {
      var isNight = t === "night";
      scene.background.copy(isNight ? nightBg : dayBg);
      cloudsGroup.visible = !isNight;
      nightSky.visible = isNight;
      hemi.intensity = isNight ? 0.52 : 1.35;
      hemi.color.setHex(isNight ? 0x93C5FD : 0xFFFFFF);
      hemi.groundColor.setHex(isNight ? 0x1E1B4B : 0xE2E8F0);
      keyLight.intensity = isNight ? 0.35 : 1.3;
      keyLight.color.setHex(isNight ? 0xC7D2FE : 0xFFFDF8);
      fillLight.intensity = isNight ? 0.22 : 0.55;
      lampLight.intensity = isNight ? 3.2 : 0.4;
      tvLight.intensity = isNight ? 2.4 : 0.35;
      trophyLight.intensity = isNight ? 2.6 : 0.3;
      lampBulbMat.emissiveIntensity = isNight ? 1.4 : 0.65;
      windowGlassMats.forEach(function (gm) {
        gm.color.setHex(isNight ? 0x1E2952 : COL.sky);
        gm.emissive.setHex(isNight ? 0x312E81 : 0xCFEAFF);
        gm.emissiveIntensity = isNight ? 0.9 : 0.6;
      });
      sconceMats.forEach(function (sm) { sm.emissiveIntensity = isNight ? 1.35 : 0.45; });
      drawTvScreen(clockT);
    }

    /* Camera flight */
    var fl = { active: false, start: 0, dur: 0.9, fromP: new V3(), fromT: new V3(), toP: new V3(), toT: new V3(), mid: null, midDone: false };
    function fly(dest, dur, mid) {
      fl.active = true; fl.start = performance.now(); fl.dur = reducedMotion ? 0.2 : dur;
      fl.fromP.copy(camera.position); fl.fromT.copy(controls.target);
      fl.toP.copy(dest.pos); fl.toT.copy(dest.tgt);
      fl.mid = mid || null; fl.midDone = false; controls.enabled = false;
    }
    function focusPose(id) {
      if (id === "hero") return { pos: new V3(-2.0, 2.2, 2.6), tgt: new V3(-2.0, 1.6, -4.05) };
      if (id === "gallery") return { pos: new V3(1.8, 2.9, 1.4), tgt: new V3(-4.8, 2.75, 1.4) };
      if (id === "cabinet") return { pos: new V3(2.3, 2.6, 2.4), tgt: new V3(2.3, 1.6, -4.1) };
      if (id === "reviews") return { pos: new V3(-0.3, 2.5, 3.0), tgt: new V3(3.4, 1.85, -0.35) };
      if (id === "secret") return { pos: new V3(-0.8, 2.3, 1.3), tgt: new V3(-3.75, 1.1, 3.65) };
      return { pos: new V3(0.4, 2.5, 6.2), tgt: new V3(3.55, 1.6, 2.85) };
    }

    /* Raycasting */
    var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    var pickables = [floorPick];
    Object.keys(sections).forEach(function (k) { sections[k].traverse(function (o) { if (o.isMesh) pickables.push(o); }); });
    petRoot.traverse(function (o) { if (o.isMesh) { o.userData.pet = true; pickables.push(o); } });

    function sectionOf(o) {
      while (o) { if (o.userData && o.userData.section) return o.userData.section; o = o.parent; }
      return null;
    }
    var down = null;
    renderer.domElement.addEventListener("pointerdown", function (e) { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    renderer.domElement.addEventListener("pointerup", function (e) {
      if (!down || state.view !== "3d" || state.mode !== "room" || fl.active) { down = null; return; }
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 500) { down = null; return; }
      down = null;
      ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      var hit = ray.intersectObjects(pickables, false)[0];
      if (!hit) return;
      var sec = sectionOf(hit.object);
      if (sec) openPanel(sec);
      else if (hit.object.userData.pet) { bun.jumpV = 4.6; Sound.hop(); }
      else if (hit.object.userData.floor) { walkTo(hit.point.x, hit.point.z); Sound.tap(); }
    });

    /* Hotspots */
    var hotspotEls = {};
    $$("[data-hotspot]").forEach(function (el) { hotspotEls[el.getAttribute("data-hotspot")] = el; });
    function updateHotspots() {
      Object.keys(hotspotEls).forEach(function (id) {
        var el = hotspotEls[id], g = sections[id];
        if (!g || !g.visible || (id === "gallery" && !wallW.visible) || state.view !== "3d" || state.mode !== "room") {
          el.classList.add("is-hidden"); return;
        }
        var p = g.localToWorld(g.userData.anchor.clone()).project(camera);
        if (p.z > 1) { el.classList.add("is-hidden"); return; }
        el.classList.remove("is-hidden");
        el.style.transform = "translate(" + ((p.x * 0.5 + 0.5) * window.innerWidth).toFixed(1) + "px," + ((-p.y * 0.5 + 0.5) * window.innerHeight).toFixed(1) + "px) translate(-50%,-100%)";
      });
    }

    window.addEventListener("resize", function () {
      var w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); setLimits();
    });

    /* Engine API */
    state.engine = {
      focus: function (id, onReveal) {
        var s = SPOTS[id]; if (s) walkTo(s.x, s.z, s.face);
        fly(focusPose(id), 0.9, onReveal);
      },
      home: function () { fly(homePose(), 0.9, null); },
      resetView: function () {
        controls.autoRotate = false;
        if (autoRotateBtn) autoRotateBtn.setAttribute("aria-pressed", "false");
        fly(homePose(), 0.85, null);
      },
      setAutoRotate: function (on) { controls.autoRotate = !!on; },
      setTheme: applySceneTheme,
      setPet: function (name) {
        showActivePet(name);
        bun.jumpV = 4.4;
      },
      snapAngle: function (val) {
        var d = homeDist();
        if (val === "top") { fly({ pos: new V3(0.01, d * 0.98, 0.5), tgt: HOME_T.clone() }, 0.85); return; }
        var rad = THREE.MathUtils.degToRad(parseFloat(val) || 45);
        var horiz = d * 0.82;
        fly({ pos: new V3(HOME_T.x + Math.sin(rad) * horiz, HOME_T.y + d * 0.48, HOME_T.z + Math.cos(rad) * horiz), tgt: HOME_T.clone() }, 0.85);
      },
      rippleImage: function (imgEl) {
        var tex = new THREE.Texture(imgEl); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
        rippleU.uTex.value = tex; rippleU.uHasTex.value = 1; rippleU.uStart.value = clockT;
      },
      celebrate: function () { bun.jumpV = 4.8; flag.rotation.x = 0; setTimeout(function () { flag.rotation.x = -1.4; }, 2600); },
      growSprout: function (st) { stem.scale.y = 1 + st * 0.35; bloom.position.y = 1.55 + st * 0.18; bloom.scale.setScalar(0.75 + st * 0.2); bun.jumpV = 3.2; },
      bloomSprout: function () { bloom.scale.setScalar(1.85); bun.jumpV = 4.8; },
      resize: function () {
        renderer.setSize(window.innerWidth, window.innerHeight);
        camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); setLimits();
      }
    };

    var clockT = 0, lastNow = performance.now(), lastTvDraw = -1;
    applySceneTheme(state.theme);

    var camDir = new V3();
    function tick(now) {
      requestAnimationFrame(tick);
      var dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now; clockT += dt;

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

      /* Smart 360° Dynamic Wall Auto-Cutaway:
         Camera jis side me hogi, us side ki wall smoothly invisible ho jayegi! */
      camDir.set(camera.position.x, 0, camera.position.z).normalize();
      walls.forEach(function (w) {
        var dot = camDir.dot(w.normal);
        var targetVis = dot > 0.22 ? 0 : 1;
        w.vis += (targetVis - w.vis) * Math.min(1, dt * 10);
        w.g.scale.y = Math.max(0.001, w.vis);
        w.g.visible = w.vis > 0.03;
      });

      /* Live degree indicator */
      if (orbitDegEl && state.view === "3d" && state.mode === "room") {
        var az = THREE.MathUtils.radToDeg(controls.getAzimuthalAngle());
        orbitDegEl.textContent = Math.round(((az % 360) + 360) % 360) + "°";
      }

      /* Pet walk, hop, ear wiggle, tail wag, and blinking */
      if (bun.target) {
        var dx = bun.target.x - bun.pos.x, dz = bun.target.z - bun.pos.z, dist = Math.hypot(dx, dz);
        if (dist < 0.08) bun.target = null;
        else {
          var step = Math.min(dist, dt * 2.5);
          bun.pos.x += (dx / dist) * step; bun.pos.z += (dz / dist) * step;
          bun.face = Math.atan2(dx, dz);
          petRoot.position.y = FLOOR + Math.abs(Math.sin(clockT * 11)) * 0.1;
        }
      }
      if (bun.jumpV !== 0 || bun.jumpY > 0) {
        bun.jumpV -= 12 * dt; bun.jumpY += bun.jumpV * dt;
        if (bun.jumpY <= 0) { bun.jumpY = 0; bun.jumpV = 0; }
      }
      petRoot.position.x = bun.pos.x; petRoot.position.z = bun.pos.z;
      if (!bun.target) petRoot.position.y = FLOOR + bun.jumpY;
      petRoot.rotation.y += (bun.face - petRoot.rotation.y) * Math.min(1, dt * 7);

      var activeEar = petEars[state.pet], activeTail = petTails[state.pet], activeEye = petEyes[state.pet];
      if (activeEar) activeEar.rotation.x = Math.sin(clockT * (bun.target ? 10 : 2.6)) * (bun.target ? 0.18 : 0.05);
      if (activeTail) activeTail.rotation.y = Math.sin(clockT * (bun.target ? 12 : 4.2)) * 0.35;
      if (activeEye) activeEye.scale.y = (clockT % 3.6) < 0.12 ? 0.12 : 1;

      /* Trophy 5-star spin */
      starMesh.rotation.y += dt * 0.9;
      starMesh.position.y = 2.02 + Math.sin(clockT * 2.2) * 0.08;
      starRing.rotation.z += dt * 0.65;
      starHalo.material.opacity = (state.theme === "night" ? 0.72 : 0.45) + Math.sin(clockT * 2.5) * 0.14;

      /* Sky animation */
      if (state.theme === "day") {
        clouds.forEach(function (c) { c.g.position.y = c.baseY + Math.sin(clockT * 0.7 + c.seed) * 0.16; });
      } else {
        starField.rotation.y += dt * 0.02;
        starPointsMat.opacity = 0.75 + Math.sin(clockT * 2.0) * 0.22;
        moonGroup.position.y = 8.2 + Math.sin(clockT * 0.5) * 0.25;
      }

      rippleU.uTime.value = clockT;
      if (clockT - lastTvDraw > 0.18) { drawTvScreen(clockT); lastTvDraw = clockT; }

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
