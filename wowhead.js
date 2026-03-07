(function () {
  "use strict";

  const TRANSLATE_API =
    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q=";
  const PROCESSED_ATTR = "data-xt-processed";

  // Store original DOM node clones keyed by comment element
  const originalNodes = new WeakMap();

  async function translateText(text) {
    const res = await fetch(TRANSLATE_API + encodeURIComponent(text));
    if (!res.ok) throw new Error(`Translate API error: ${res.status}`);
    const data = await res.json();
    return data[0].map((seg) => seg[0]).join("");
  }

  function saveOriginalNodes(el) {
    const clones = [];
    for (const child of el.childNodes) {
      clones.push(child.cloneNode(true));
    }
    return clones;
  }

  function restoreNodes(el, clones) {
    el.textContent = "";
    for (const node of clones) {
      el.appendChild(node.cloneNode(true));
    }
  }

  function findCommentBodies(container) {
    // Wowhead comment bodies use .comment-body or nesting inside comment containers
    let bodies = container.querySelectorAll(".comment-body");
    if (bodies.length === 0) {
      // Fallback: try broader selectors for Wowhead's Listview comments
      bodies = container.querySelectorAll(
        '.listview-row .text, .comment .body, [class*="comment"] .text'
      );
    }
    return bodies;
  }

  function createTranslateButton() {
    const btn = document.createElement("a");
    btn.className = "xt-wh-btn";
    btn.textContent = "Translate All";
    btn.title = "Translate all comments to Simplified Chinese";
    btn.href = "javascript:void(0)";
    return btn;
  }

  async function translateComment(el) {
    const text = el.innerText.trim();
    if (!text) return;

    // Save original nodes
    if (!originalNodes.has(el)) {
      originalNodes.set(el, saveOriginalNodes(el));
    }

    try {
      const translated = await translateText(text);
      el.textContent = translated;
      el.classList.add("xt-translated");
    } catch (e) {
      console.error("[X-Translate] Failed to translate comment:", e);
    }
  }

  function restoreComment(el) {
    const saved = originalNodes.get(el);
    if (saved) {
      restoreNodes(el, saved);
      el.classList.remove("xt-translated");
      originalNodes.delete(el);
    }
  }

  async function handleTranslateAll(btn, container) {
    const bodies = findCommentBodies(container);
    if (bodies.length === 0) {
      console.warn("[X-Translate] No comment bodies found");
      return;
    }

    // Restore mode
    if (btn.dataset.translated === "true") {
      bodies.forEach(restoreComment);
      btn.dataset.translated = "false";
      btn.textContent = "Translate All";
      btn.title = "Translate all comments to Simplified Chinese";
      btn.classList.remove("xt-wh-btn--restore");
      return;
    }

    // Translate mode
    btn.classList.add("xt-wh-btn--loading");
    btn.textContent = "Translating...";
    btn.style.pointerEvents = "none";

    try {
      // Translate in batches of 5 to avoid overwhelming the API
      const els = Array.from(bodies);
      for (let i = 0; i < els.length; i += 5) {
        const batch = els.slice(i, i + 5);
        await Promise.all(batch.map(translateComment));
      }
      btn.dataset.translated = "true";
      btn.textContent = "Restore";
      btn.title = "Restore original text";
      btn.classList.add("xt-wh-btn--restore");
    } catch (e) {
      console.error("[X-Translate]", e);
      btn.textContent = "Error - Retry";
    } finally {
      btn.classList.remove("xt-wh-btn--loading");
      btn.style.pointerEvents = "";
    }
  }

  function injectButton(nav) {
    if (nav.hasAttribute(PROCESSED_ATTR)) return;
    nav.setAttribute(PROCESSED_ATTR, "true");

    // Find the comment list container from the parent Listview
    const listview = nav.closest(".listview-band-top")?.parentElement;
    const container =
      (listview && listview.querySelector(".listview-scroller-horizontal")) ||
      listview ||
      nav.parentElement;

    const btn = createTranslateButton();
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      handleTranslateAll(btn, container);
    });

    nav.appendChild(btn);
    console.log("[X-Translate] Translate button injected into Wowhead comments");
  }

  function scan() {
    // Look for nav controls inside band-top areas
    const navs = document.querySelectorAll(
      ".listview-band-top .listview-nav.listview-nav-nocontrols"
    );
    navs.forEach((nav) => {
      const listview = nav.closest(".listview-band-top")?.parentElement;
      if (
        listview &&
        listview.querySelector(".listview-scroller-horizontal")
      ) {
        injectButton(nav);
      }
    });
  }

  // Initial scan
  scan();

  // Watch for dynamically loaded comment sections
  const observer = new MutationObserver(() => scan());
  observer.observe(document.body, { childList: true, subtree: true });
})();
