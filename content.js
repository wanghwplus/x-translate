(function () {
  "use strict";

  const TRANSLATE_API =
    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q=";
  const PROCESSED_ATTR = "data-xt-processed";

  // Store original DOM nodes keyed by article element
  const originalNodes = new WeakMap();

  async function translateText(text) {
    const res = await fetch(TRANSLATE_API + encodeURIComponent(text));
    if (!res.ok) throw new Error(`Translate API error: ${res.status}`);
    const data = await res.json();
    return data[0].map((seg) => seg[0]).join("");
  }

  function getTweetText(article) {
    return article.querySelector('div[data-testid="tweetText"]');
  }

  function createButton() {
    const btn = document.createElement("button");
    btn.className = "xt-btn";
    btn.textContent = "🌐";
    btn.title = "翻译推文";
    return btn;
  }

  function saveOriginalNodes(tweetTextEl) {
    const clones = [];
    for (const child of tweetTextEl.childNodes) {
      if (child.nodeType === 1 && child.classList.contains("xt-btn")) continue;
      clones.push(child.cloneNode(true));
    }
    return clones;
  }

  function restoreOriginalNodes(tweetTextEl, clones) {
    tweetTextEl.textContent = "";
    for (const node of clones) {
      tweetTextEl.appendChild(node.cloneNode(true));
    }
  }

  async function handleClick(btn, article) {
    const tweetTextEl = getTweetText(article);
    if (!tweetTextEl) return;

    // Restore original text
    if (btn.dataset.translated === "true") {
      const saved = originalNodes.get(article);
      if (saved) restoreOriginalNodes(tweetTextEl, saved);
      tweetTextEl.appendChild(btn);
      btn.dataset.translated = "false";
      btn.textContent = "🌐";
      btn.title = "翻译推文";
      btn.classList.remove("xt-btn--restore");
      return;
    }

    // Save original nodes
    originalNodes.set(article, saveOriginalNodes(tweetTextEl));
    const originalText = tweetTextEl.innerText;

    // Loading state
    btn.classList.add("xt-btn--loading");
    btn.disabled = true;
    btn.textContent = "";

    try {
      const translated = await translateText(originalText);
      tweetTextEl.textContent = translated;
      tweetTextEl.appendChild(btn);
      btn.dataset.translated = "true";
      btn.textContent = "↩";
      btn.title = "还原原文";
      btn.classList.add("xt-btn--restore");
    } catch (e) {
      console.error("[X-Translate]", e);
      btn.textContent = "⚠";
      btn.title = "翻译失败，点击重试";
      // Restore on failure
      const saved = originalNodes.get(article);
      if (saved) restoreOriginalNodes(tweetTextEl, saved);
      tweetTextEl.appendChild(btn);
      setTimeout(() => {
        btn.textContent = "🌐";
        btn.title = "翻译推文";
      }, 2000);
    } finally {
      btn.classList.remove("xt-btn--loading");
      btn.disabled = false;
    }
  }

  function processTweet(article) {
    if (article.hasAttribute(PROCESSED_ATTR)) return;
    const tweetTextEl = getTweetText(article);
    if (!tweetTextEl) return;

    article.setAttribute(PROCESSED_ATTR, "true");

    const btn = createButton();
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      e.preventDefault();
      handleClick(btn, article);
    });

    // Insert button inline after the last text in the tweet
    tweetTextEl.appendChild(btn);
  }

  function scanTweets() {
    document.querySelectorAll('article[data-testid="tweet"]').forEach(processTweet);
  }

  // Initial scan
  scanTweets();

  // Watch for dynamically loaded tweets
  const observer = new MutationObserver(() => scanTweets());
  observer.observe(document.body, { childList: true, subtree: true });
})();
