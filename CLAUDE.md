# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

X Translate is a Chrome extension (Manifest V3) that adds a translate button next to tweets on x.com/twitter.com. Clicking the button translates tweet text to Simplified Chinese via Google Translate's free web API.

## Architecture

This is a minimal Chrome extension with no build step — plain JS/CSS injected as content scripts.

- **manifest.json** — Extension config. Content scripts auto-inject on `x.com` and `twitter.com`. Uses `host_permissions` for Google Translate API access.
- **content.js** — Single IIFE containing all logic:
  - `MutationObserver` on `document.body` detects dynamically loaded tweets (x.com is a SPA)
  - Tweet selector: `article[data-testid="tweet"]` → `div[data-testid="tweetText"]`
  - `data-xt-processed` attribute prevents duplicate button injection
  - Original DOM nodes stored in a `WeakMap` keyed by article element (avoids innerHTML for XSS safety)
  - Translation API: `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q=TEXT`
- **content.css** — Button styling with `.xt-btn` base class, `--loading` and `--restore` modifier states. Button is `position: absolute` relative to the tweet's parent container.

## Development

No build tools, bundler, or dependencies. Load directly as an unpacked extension:

1. Open `chrome://extensions` → enable Developer Mode
2. "Load unpacked" → select this directory
3. After code changes, click the reload button on the extension card, then refresh x.com

## Key Conventions

- All CSS classes prefixed with `xt-` to avoid conflicts with x.com styles
- Console logs prefixed with `[X-Translate]`
- DOM manipulation uses `textContent` and node cloning — never `innerHTML`
