/* ============================================================================
 * SavLife Template Script — site-tinker-pro
 * Hinglish comments ke saath safe, zero-dependency Vanilla JS
 * ============================================================================ */
(function () {
  "use strict";

  // 1. Sticky Header Scroll State aur Mobile Menu Toggle
  var header = document.getElementById("siteHeader");
  var navToggle = document.getElementById("navToggle");
  var navMenu = document.getElementById("navMenu");

  function syncHeaderScroll() {
    if (!header) return;
    if (window.scrollY > 40) {
      header.classList.add("scrolled");
    } else {
      header.classList.remove("scrolled");
    }
  }

  window.addEventListener("scroll", syncHeaderScroll, { passive: true });
  syncHeaderScroll();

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

  // 2. Dynamic Sections ke liye Graceful Empty-State Handling
  function toggleEmptyState(containerId, emptyId) {
    var container = document.getElementById(containerId);
    var emptyBox = document.getElementById(emptyId);
    if (!container || !emptyBox) return;

    var hasContent = container.textContent.trim().length > 0 || container.querySelector("img");
    if (!hasContent) {
      container.style.display = "none";
      emptyBox.hidden = false;
    } else {
      emptyBox.hidden = true;
    }
  }

  // 3. Gallery Images par Safe onerror Fallback Lagao
  function protectGalleryImages() {
    var gallery = document.getElementById("galleryContainer");
    if (!gallery) return;

    var imgs = gallery.querySelectorAll("img");
    imgs.forEach(function (img) {
      img.addEventListener("error", function () {
        var wrapper = img.parentElement;
        if (wrapper && wrapper !== gallery) {
          wrapper.style.display = "none";
        } else {
          img.style.display = "none";
        }
      });
    });
  }

  // 4. Safe Click Tracking (tel: aur WhatsApp) bina default navigation tode
  function fireSavLifeTrack(eventName) {
    try {
      if (typeof window.SavLifeTrack === "function") {
        window.SavLifeTrack(eventName);
      }
    } catch (_) {
      // Tracking error kabhi navigation block nahi karega
    }
  }

  document.addEventListener(
    "click",
    function (event) {
      var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
      if (!link) return;

      var href = (link.getAttribute("href") || "").trim().toLowerCase();
      if (href.indexOf("tel:") === 0) {
        fireSavLifeTrack("call_click");
      } else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) {
        fireSavLifeTrack("whatsapp_click");
      }
    },
    true
  );

  // 5. Footer Year Sync aur Initial Checks
  var yearEl = document.getElementById("currentYear");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  protectGalleryImages();
  toggleEmptyState("servicesContainer", "servicesEmpty");
  toggleEmptyState("galleryContainer", "galleryEmpty");
  toggleEmptyState("reviewsContainer", "reviewsEmpty");
})();