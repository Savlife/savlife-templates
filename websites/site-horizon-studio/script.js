(function () {
  "use strict";

  // SavLife Analytics Hook helper (navigation block kiye bina)
  function sendTrackEvent(eventName, meta) {
    try {
      if (typeof window.SavLifeTrack === "function") {
        window.SavLifeTrack(eventName, meta || {});
      }
    } catch (_err) {
      // Analytics error ko silently ignore karo
    }
  }

  // Mobile navigation drawer toggle logic
  function initMobileMenu() {
    var toggleBtn = document.getElementById("hzMenuBtn");
    var drawer = document.getElementById("hzMobileDrawer");
    if (!toggleBtn || !drawer) return;

    function setOpen(open) {
      drawer.hidden = !open;
      toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
    }

    toggleBtn.addEventListener("click", function () {
      setOpen(drawer.hidden);
    });

    drawer.addEventListener("click", function (ev) {
      if (ev.target && ev.target.closest("a")) {
        setOpen(false);
      }
    });
  }

  // Call, WhatsApp aur Save Contact clicks track karo
  function initClickTracking() {
    document.addEventListener("click", function (ev) {
      var link = ev.target && ev.target.closest ? ev.target.closest("a") : null;
      if (!link) return;

      var href = (link.getAttribute("href") || "").toLowerCase();
      var action = link.getAttribute("data-track-action") || "";

      if (href.indexOf("tel:") === 0) {
        sendTrackEvent("call_click", { action: action, href: href });
      } else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) {
        sendTrackEvent("whatsapp_click", { action: action, href: href });
      } else if (link.hasAttribute("download") && href.indexOf("data:") === 0) {
        sendTrackEvent("save_contact_click", { action: action });
      } else if (action === "visit_map") {
        sendTrackEvent("map_click", { action: action });
      }
    });
  }

  // Hero aur Gallery images ke liye safe error fallback
  function initImageGuards() {
    var heroImg = document.getElementById("hzHeroImg");
    if (heroImg) {
      heroImg.addEventListener("error", function () {
        heroImg.style.display = "none";
      });
    }

    var galleryImgs = document.querySelectorAll("#hzGalleryGrid img");
    galleryImgs.forEach(function (img) {
      img.addEventListener("error", function () {
        var wrapper = img.closest("figure, .gallery-item, a") || img;
        wrapper.classList.add("hz-gallery-item-hidden");
        checkEmptyStates();
      });
    });
  }

  // Agar dynamic blocks empty render hon to clean fallback dikhao
  function isNodeEffectivelyEmpty(el) {
    if (!el) return true;
    var text = (el.textContent || "").replace(/\s+/g, "");
    var hasToken = text.indexOf("{{") !== -1 && text.indexOf("}}") !== -1;
    var visibleImgs = el.querySelectorAll("img:not(.hz-gallery-item-hidden)").length;
    if (visibleImgs > 0) return false;
    return text.length === 0 || hasToken;
  }

  function checkEmptyStates() {
    var servicesGrid = document.getElementById("hzServicesList");
    var servicesEmpty = document.getElementById("hzServicesEmpty");
    if (servicesGrid && servicesEmpty) {
      var noServices = isNodeEffectivelyEmpty(servicesGrid);
      servicesGrid.hidden = noServices;
      servicesEmpty.hidden = !noServices;
    }

    var galleryGrid = document.getElementById("hzGalleryGrid");
    var galleryEmpty = document.getElementById("hzGalleryEmpty");
    if (galleryGrid && galleryEmpty) {
      var activeImgs = galleryGrid.querySelectorAll("img:not(.hz-gallery-item-hidden)").length;
      var emptyGallery = activeImgs === 0 && isNodeEffectivelyEmpty(galleryGrid);
      galleryGrid.hidden = emptyGallery;
      galleryEmpty.hidden = !emptyGallery;
    }
  }

  // Subtle scroll reveal (reduced-motion respect karte hue)
  function initScrollReveal() {
    var items = document.querySelectorAll(".hz-reveal");
    if (!items.length || !("IntersectionObserver" in window)) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    items.forEach(function (el) {
      el.classList.add("hz-pending");
    });

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.remove("hz-pending");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    items.forEach(function (el) {
      observer.observe(el);
    });
  }

  // Footer copyright year update
  function initYear() {
    var yearEl = document.getElementById("hzYear");
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }
  }

  // Boot sequence
  initMobileMenu();
  initClickTracking();
  initImageGuards();
  checkEmptyStates();
  initScrollReveal();
  initYear();
})();