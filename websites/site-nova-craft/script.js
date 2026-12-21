/* ============================================================================
 * SavLife Template Script — site-nova-craft
 * Hinglish comments ke saath safe, zero-dependency Vanilla JS
 * ============================================================================ */
(function () {
  "use strict";

  // 1. Sticky Header Shadow aur Mobile Menu Toggle
  var header = document.getElementById("siteHeader");
  var navToggle = document.getElementById("navToggle");
  var navMenu = document.getElementById("navMenu");

  function syncHeaderShadow() {
    if (!header) return;
    if (window.scrollY > 16) {
      header.classList.add("scrolled");
    } else {
      header.classList.remove("scrolled");
    }
  }

  window.addEventListener("scroll", syncHeaderShadow, { passive: true });
  syncHeaderShadow();

  if (navToggle && navMenu) {
    navToggle.addEventListener("click", function () {
      var isOpen = navMenu.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    navMenu.addEventListener("click", function (event) {
      if (event.target && event.target.closest("a")) {
        navMenu.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // 2. Dynamic Sections ke liye Graceful Empty-State Check
  function syncEmptyState(containerId, emptyId) {
    var container = document.getElementById(containerId);
    var emptyBox = document.getElementById(emptyId);
    if (!container || !emptyBox) return;

    var hasVisibleContent =
      container.textContent.trim().length > 0 || container.querySelector("img");
    if (!hasVisibleContent) {
      container.style.display = "none";
      emptyBox.hidden = false;
    } else {
      emptyBox.hidden = true;
    }
  }

  // 3. Gallery Images par Safe onerror Fallback
  function bindGalleryFallbacks() {
    var gallery = document.getElementById("galleryContainer");
    if (!gallery) return;

    var images = gallery.querySelectorAll("img");
    images.forEach(function (img) {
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

  // 4. Safe Click Tracking (tel: aur WhatsApp) bina default navigation tode
  function trackEventSafely(eventName) {
    try {
      if (typeof window.SavLifeTrack === "function") {
        window.SavLifeTrack(eventName);
      }
    } catch (_) {
      // Tracking error kabhi link click block nahi karega
    }
  }

  document.addEventListener(
    "click",
    function (event) {
      var anchor =
        event.target && event.target.closest ? event.target.closest("a[href]") : null;
      if (!anchor) return;

      var href = (anchor.getAttribute("href") || "").trim().toLowerCase();
      if (href.indexOf("tel:") === 0) {
        trackEventSafely("call_click");
      } else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) {
        trackEventSafely("whatsapp_click");
      }
    },
    true
  );

  // 5. Footer Year Sync aur Initial Setup
  var yearEl = document.getElementById("currentYear");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  bindGalleryFallbacks();
  syncEmptyState("servicesContainer", "servicesEmpty");
  syncEmptyState("galleryContainer", "galleryEmpty");
  syncEmptyState("reviewsContainer", "reviewsEmpty");
})();