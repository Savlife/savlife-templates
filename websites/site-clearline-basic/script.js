(function () {
  "use strict";

  // Optional SavLifeTrack hook caller
  function emitTrack(name, data) {
    try {
      if (typeof window.SavLifeTrack === "function") {
        window.SavLifeTrack(name, data || {});
      }
    } catch (_err) {
      // Analytics error ko ignore karo
    }
  }

  // Phone, WhatsApp aur VCF click tracking (default navigation safe)
  function bindTracking() {
    document.addEventListener("click", function (ev) {
      var anchor = ev.target && ev.target.closest ? ev.target.closest("a") : null;
      if (!anchor) return;

      var href = (anchor.getAttribute("href") || "").toLowerCase();
      var id = anchor.getAttribute("data-track-id") || "";

      if (href.indexOf("tel:") === 0) {
        emitTrack("call_click", { id: id, href: href });
      } else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) {
        emitTrack("whatsapp_click", { id: id, href: href });
      } else if (anchor.hasAttribute("download") && href.indexOf("data:") === 0) {
        emitTrack("save_contact_click", { id: id });
      }
    });
  }

  // Broken image fallback
  function bindImageFallback() {
    var hero = document.getElementById("clHeroImg");
    if (hero) {
      hero.addEventListener("error", function () {
        hero.style.display = "none";
      });
    }

    var imgs = document.querySelectorAll("#clGalleryList img");
    imgs.forEach(function (img) {
      img.addEventListener("error", function () {
        var holder = img.closest("figure, a, .gallery-item") || img;
        holder.classList.add("cl-hidden-img");
        syncEmptyStates();
      });
    });
  }

  // Empty block check helper
  function isBlankBlock(el) {
    if (!el) return true;
    var text = (el.textContent || "").replace(/\s+/g, "");
    var rawToken = text.indexOf("{{") !== -1 && text.indexOf("}}") !== -1;
    var liveImgs = el.querySelectorAll("img:not(.cl-hidden-img)").length;
    if (liveImgs > 0) return false;
    return text.length === 0 || rawToken;
  }

  function syncEmptyStates() {
    var srv = document.getElementById("clServicesList");
    var srvEmpty = document.getElementById("clServicesEmpty");
    if (srv && srvEmpty) {
      var hideSrv = isBlankBlock(srv);
      srv.hidden = hideSrv;
      srvEmpty.hidden = !hideSrv;
    }

    var gal = document.getElementById("clGalleryList");
    var galEmpty = document.getElementById("clGalleryEmpty");
    if (gal && galEmpty) {
      var liveCount = gal.querySelectorAll("img:not(.cl-hidden-img)").length;
      var hideGal = liveCount === 0 && isBlankBlock(gal);
      gal.hidden = hideGal;
      galEmpty.hidden = !hideGal;
    }
  }

  // Current year in footer
  function setFooterYear() {
    var yr = document.getElementById("clYear");
    if (yr) {
      yr.textContent = String(new Date().getFullYear());
    }
  }

  bindTracking();
  bindImageFallback();
  syncEmptyStates();
  setFooterYear();
})();
