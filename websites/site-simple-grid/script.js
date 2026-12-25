(function () {
  "use strict";

  // SavLife analytics safe tracking helper
  function sgTrack(evt) {
    if (!evt) return;
    try {
      if (typeof window.SavLifeTrack === "function") {
        window.SavLifeTrack(evt);
      }
    } catch (e) {
      // Safe silent catch
    }
  }

  // Phone, WhatsApp, Map aur Save Contact click tracking
  document.addEventListener("click", function (event) {
    var anchor = event.target.closest("a[href]");
    if (!anchor) return;

    var custom = anchor.getAttribute("data-sg-track");
    if (custom) {
      sgTrack(custom);
      return;
    }

    var href = (anchor.getAttribute("href") || "").toLowerCase();
    if (href.indexOf("tel:") === 0) {
      sgTrack("call_click");
    } else if (href.indexOf("wa.me") !== -1 || href.indexOf("whatsapp.com") !== -1) {
      sgTrack("whatsapp_click");
    }
  });

  // WhatsApp Quick Enquiry Form submit handler
  var form = document.getElementById("sg-wa-form");
  var errEl = document.getElementById("sg-form-err");

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var name = (form.elements.name.value || "").trim();
      var phone = (form.elements.phone.value || "").trim();
      var message = (form.elements.message.value || "").trim();

      if (!name || !phone || !message) {
        if (errEl) {
          errEl.textContent = "Please enter your name, phone number, and message.";
          errEl.hidden = false;
        }
        return;
      }

      if (errEl) errEl.hidden = true;

      var waNum = (form.getAttribute("data-wa") || "").replace(/[^\d]/g, "");
      var bizName = form.getAttribute("data-biz") || "your business";
      var body = "Hello " + bizName + ",\nName: " + name + "\nPhone: " + phone + "\nMessage: " + message;

      sgTrack("whatsapp_form_submit");
      window.open("https://wa.me/" + waNum + "?text=" + encodeURIComponent(body), "_blank", "noopener,noreferrer");
    });
  }

  // Empty-state fallback helper (Services, Gallery, Reviews)
  function checkEmptyBlock(boxId, fallbackId) {
    var box = document.getElementById(boxId);
    var fallback = document.getElementById(fallbackId);
    if (!box || !fallback) return;

    var text = (box.textContent || "").trim();
    var hasImg = box.querySelectorAll("img").length > 0;
    if (!text && !hasImg && box.children.length === 0) {
      box.hidden = true;
      fallback.hidden = false;
    }
  }

  // Broken gallery/hero images safely hide karne ka logic
  function guardImages() {
    var gallery = document.getElementById("sg-gallery-box");
    if (gallery) {
      var imgs = gallery.querySelectorAll("img");
      var failed = 0;

      function hideBad(img) {
        failed += 1;
        var parent = img.parentElement;
        if (parent && parent !== gallery && parent.children.length <= 2) {
          parent.style.display = "none";
        } else {
          img.style.display = "none";
        }
        if (imgs.length > 0 && failed >= imgs.length) {
          var fb = document.getElementById("sg-gallery-empty");
          if (fb) {
            gallery.hidden = true;
            fb.hidden = false;
          }
        }
      }

      imgs.forEach(function (img) {
        img.addEventListener("error", function () { hideBad(img); });
        if (img.complete && img.naturalWidth === 0) hideBad(img);
      });
    }

    var heroBg = document.querySelector(".sg-hero-bg");
    if (heroBg) {
      heroBg.addEventListener("error", function () { heroBg.style.display = "none"; });
      if (heroBg.complete && heroBg.naturalWidth === 0) heroBg.style.display = "none";
    }
  }

  // Dynamic footer year
  var yearNode = document.getElementById("sg-year");
  if (yearNode) {
    yearNode.textContent = String(new Date().getFullYear());
  }

  checkEmptyBlock("sg-services-box", "sg-services-empty");
  checkEmptyBlock("sg-gallery-box", "sg-gallery-empty");
  checkEmptyBlock("sg-reviews-box", "sg-reviews-empty");
  guardImages();
})();