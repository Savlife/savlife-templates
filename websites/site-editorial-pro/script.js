(function () {
  "use strict";

  // SavLife analytics safe tracking helper (default navigation break nahi karega)
  function trackEvent(eventName) {
    if (!eventName) return;
    try {
      if (typeof window.SavLifeTrack === "function") {
        window.SavLifeTrack(eventName);
      }
    } catch (err) {
      // Silent fail taaki user experience disturb na ho
    }
  }

  // Sticky header scroll state
  var header = document.getElementById("site-header");
  function updateHeaderState() {
    if (!header) return;
    if (window.scrollY > 12) {
      header.classList.add("is-scrolled");
    } else {
      header.classList.remove("is-scrolled");
    }
  }
  window.addEventListener("scroll", updateHeaderState, { passive: true });
  updateHeaderState();

  // Mobile drawer menu open / close logic
  var menuToggle = document.getElementById("menu-toggle");
  var mobileDrawer = document.getElementById("mobile-drawer");
  var drawerClose = document.getElementById("drawer-close");

  function setDrawerOpen(isOpen) {
    if (!mobileDrawer || !menuToggle) return;
    mobileDrawer.hidden = !isOpen;
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    document.body.style.overflow = isOpen ? "hidden" : "";
  }

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener("click", function () {
      setDrawerOpen(mobileDrawer.hidden);
    });
  }

  if (drawerClose) {
    drawerClose.addEventListener("click", function () {
      setDrawerOpen(false);
    });
  }

  if (mobileDrawer) {
    mobileDrawer.addEventListener("click", function (event) {
      if (event.target === mobileDrawer || event.target.closest("a")) {
        setDrawerOpen(false);
      }
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && mobileDrawer && !mobileDrawer.hidden) {
      setDrawerOpen(false);
    }
  });

  // Phone, WhatsApp, Map aur Save Contact click tracking
  document.addEventListener("click", function (event) {
    var link = event.target.closest("a[href]");
    if (!link) return;

    var href = (link.getAttribute("href") || "").toLowerCase();
    var customTrack = link.getAttribute("data-track");

    if (customTrack) {
      trackEvent(customTrack);
      return;
    }

    if (href.indexOf("tel:") === 0) {
      trackEvent("call_click");
    } else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) {
      trackEvent("whatsapp_click");
    }
  });

  // WhatsApp Quick Enquiry Form submit handler (zero backend)
  var waForm = document.getElementById("wa-enquiry-form");
  var waError = document.getElementById("wa-form-error");

  if (waForm) {
    waForm.addEventListener("submit", function (event) {
      event.preventDefault();

      var name = (waForm.elements.name.value || "").trim();
      var phone = (waForm.elements.phone.value || "").trim();
      var msg = (waForm.elements.message.value || "").trim();

      if (!name || !phone || !msg) {
        if (waError) {
          waError.textContent = "Please fill your name, phone number, and message.";
          waError.hidden = false;
        }
        return;
      }

      if (waError) {
        waError.hidden = true;
      }

      var rawWa = (waForm.getAttribute("data-whatsapp") || "").replace(/[^\d]/g, "");
      var biz = waForm.getAttribute("data-business") || "your business";
      var text = "Hello " + biz + ",\nName: " + name + "\nPhone: " + phone + "\nEnquiry: " + msg;
      var url = "https://wa.me/" + rawWa + "?text=" + encodeURIComponent(text);

      trackEvent("whatsapp_form_submit");
      window.open(url, "_blank", "noopener,noreferrer");
    });
  }

  // Dynamic block empty-state check helper
  function hasRealContent(container) {
    if (!container) return false;
    var text = (container.textContent || "").trim();
    if (!text && container.querySelectorAll("img").length === 0) {
      return false;
    }
    return text.length > 0 || container.children.length > 0;
  }

  function applyEmptyState(containerId, emptyId) {
    var container = document.getElementById(containerId);
    var emptyCard = document.getElementById(emptyId);
    if (!container || !emptyCard) return;

    if (!hasRealContent(container)) {
      container.hidden = true;
      emptyCard.hidden = false;
    }
  }

  // Gallery images par safe error hiding (broken image icon nahi dikhega)
  function attachGalleryFallbacks() {
    var gallery = document.getElementById("gallery-container");
    if (!gallery) return;

    var imgs = gallery.querySelectorAll("img");
    var brokenCount = 0;

    function handleImageError(img) {
      brokenCount += 1;
      var card = img.parentElement;
      if (card && card !== gallery && card.children.length <= 2) {
        card.style.display = "none";
      } else {
        img.style.display = "none";
      }
      if (imgs.length > 0 && brokenCount >= imgs.length) {
        var emptyCard = document.getElementById("gallery-empty");
        if (emptyCard) {
          gallery.hidden = true;
          emptyCard.hidden = false;
        }
      }
    }

    imgs.forEach(function (img) {
      img.addEventListener("error", function () {
        handleImageError(img);
      });
      if (img.complete && img.naturalWidth === 0) {
        handleImageError(img);
      }
    });
  }

  // Hero image agar missing/broken ho to clean gradient background dikhega
  var heroImg = document.querySelector(".hero-img");
  if (heroImg) {
    heroImg.addEventListener("error", function () {
      heroImg.style.display = "none";
    });
    if (heroImg.complete && heroImg.naturalWidth === 0) {
      heroImg.style.display = "none";
    }
  }

  // Dynamic footer year update
  var yearEl = document.getElementById("current-year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Run checks on load
  applyEmptyState("services-container", "services-empty");
  applyEmptyState("gallery-container", "gallery-empty");
  applyEmptyState("reviews-container", "reviews-empty");
  attachGalleryFallbacks();
})();