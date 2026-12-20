(function () {
  "use strict";

  // Safe analytics hook: SavLifeTrack agar available ho toh fire karega
  function trackEvent(eventName) {
    try {
      if (typeof window.SavLifeTrack === "function") {
        window.SavLifeTrack(eventName);
      }
    } catch (_) {
      // Navigation kabhi block nahi hona chahiye
    }
  }

  // Click tracking for tel:, WhatsApp, VCF, aur Map links
  function initClickTracking() {
    document.addEventListener("click", function (event) {
      var anchor = event.target.closest("a");
      if (!anchor) return;

      var href = (anchor.getAttribute("href") || "").toLowerCase();
      var customTag = anchor.getAttribute("data-track");

      if (href.indexOf("tel:") === 0) {
        trackEvent(customTag || "click_call");
      } else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) {
        trackEvent(customTag || "click_whatsapp");
      } else if (customTag) {
        trackEvent(customTag);
      }
    });
  }

  // Dynamic blocks (Services, Gallery, Reviews) empty hone par graceful fallback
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

  // Gallery images agar broken hon toh safely hide kar do
  function initGalleryImageSafety() {
    var gallery = document.getElementById("gallery-container");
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

  // Footer year auto-update
  function initFooterYear() {
    var yearEl = document.getElementById("current-year");
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }
  }

  // Boot all safe handlers on DOM ready
  document.addEventListener("DOMContentLoaded", function () {
    initClickTracking();
    handleEmptyState("services-container", "services-empty");
    handleEmptyState("gallery-container", "gallery-empty");
    handleEmptyState("reviews-container", "reviews-empty");
    initGalleryImageSafety();
    initFooterYear();
  });
})();