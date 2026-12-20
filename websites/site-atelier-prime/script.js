(function () {
  "use strict";

  // Safe analytics helper: SavLifeTrack hook ho toh call karega bina navigation roke
  function trackEvent(eventName) {
    try {
      if (typeof window.SavLifeTrack === "function") {
        window.SavLifeTrack(eventName);
      }
    } catch (_) {
      // Analytics error se user flow break nahi hona chahiye
    }
  }

  // Tel, WhatsApp, Map aur VCF clicks ka safe tracking
  function initClickTracking() {
    document.addEventListener("click", function (event) {
      var link = event.target.closest("a");
      if (!link) return;

      var href = (link.getAttribute("href") || "").toLowerCase();
      var tag = link.getAttribute("data-track");

      if (href.indexOf("tel:") === 0) {
        trackEvent(tag || "click_call");
      } else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) {
        trackEvent(tag || "click_whatsapp");
      } else if (tag) {
        trackEvent(tag);
      }
    });
  }

  // Sticky navbar scroll shadow + mobile menu toggle
  function initNavbar() {
    var nav = document.getElementById("nav");
    var toggle = document.getElementById("nav-toggle");
    var menu = document.getElementById("nav-menu");

    if (nav) {
      window.addEventListener("scroll", function () {
        if (window.scrollY > 24) {
          nav.classList.add("scrolled");
        } else {
          nav.classList.remove("scrolled");
        }
      }, { passive: true });
    }

    if (toggle && menu) {
      toggle.addEventListener("click", function () {
        var isOpen = menu.classList.toggle("open");
        toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
      });

      menu.addEventListener("click", function (event) {
        if (event.target.closest("a")) {
          menu.classList.remove("open");
          toggle.setAttribute("aria-expanded", "false");
        }
      });
    }
  }

  // Dynamic sections empty hone par graceful fallback dikhao
  function handleEmptyState(containerId, emptyId) {
    var container = document.getElementById(containerId);
    var emptyEl = document.getElementById(emptyId);
    if (!container || !emptyEl) return;

    var hasContent = container.children.length > 0 || container.textContent.trim().length > 0;
    if (!hasContent) {
      container.hidden = true;
      emptyEl.hidden = false;
    }
  }

  // Gallery mein koi broken image ho toh safely hide kar do
  function initGallerySafety() {
    var gallery = document.getElementById("gallery-container");
    if (!gallery) return;

    var imgs = gallery.querySelectorAll("img");
    imgs.forEach(function (img) {
      img.addEventListener("error", function () {
        var parent = img.parentElement;
        if (parent && parent !== gallery) {
          parent.style.display = "none";
        } else {
          img.style.display = "none";
        }
      });
    });
  }

  // Footer copyright year auto-update
  function initFooterYear() {
    var yearEl = document.getElementById("current-year");
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }
  }

  // DOM ready par sab handlers boot karo
  document.addEventListener("DOMContentLoaded", function () {
    initClickTracking();
    initNavbar();
    handleEmptyState("services-container", "services-empty");
    handleEmptyState("gallery-container", "gallery-empty");
    handleEmptyState("reviews-container", "reviews-empty");
    initGallerySafety();
    initFooterYear();
  });
})();