/**
 * BigQuery Release Notes Viewer — Frontend Logic
 */

(() => {
  "use strict";

  // ── DOM refs ──────────────────────────────────────────────
  const releasesContainer = document.getElementById("releases-container");
  const refreshBtn = document.getElementById("refresh-btn");
  const refreshLabel = document.getElementById("refresh-label");
  const refreshSpinner = document.getElementById("refresh-spinner");
  const countBadge = document.getElementById("count-badge");
  const tweetBar = document.getElementById("tweet-bar");
  const tweetPreview = document.getElementById("tweet-preview");
  const tweetBtn = document.getElementById("tweet-btn");
  const deselectBtn = document.getElementById("deselect-btn");

  // ── State ─────────────────────────────────────────────────
  let entries = [];
  let selectedIndex = -1;
  let isLoading = false;

  // ── Helpers ───────────────────────────────────────────────

  /** Strip HTML tags and collapse whitespace. */
  function stripHtml(html) {
    const tmp = document.createElement("div");
    tmp.innerHTML = html;
    return (tmp.textContent || tmp.innerText || "").replace(/\s+/g, " ").trim();
  }

  /** Truncate text to a max length. */
  function truncate(text, max = 200) {
    return text.length > max ? text.slice(0, max) + "…" : text;
  }

  /** Build a Twitter/X intent URL. */
  function buildTweetUrl(entry) {
    const plainContent = truncate(stripHtml(entry.content), 160);
    const text = `📢 ${entry.title}\n\n${plainContent}\n\n#BigQuery #GoogleCloud`;
    const url = entry.link;
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  }

  // ── Rendering ─────────────────────────────────────────────

  function showSkeleton() {
    releasesContainer.innerHTML = `
      <div class="skeleton">
        ${Array.from({ length: 6 })
          .map(
            () => `
          <div class="skeleton__card">
            <div class="skeleton__line skeleton__line--med"></div>
            <div class="skeleton__line skeleton__line--long"></div>
            <div class="skeleton__line skeleton__line--short"></div>
          </div>`
          )
          .join("")}
      </div>`;
  }

  function showError(message) {
    releasesContainer.innerHTML = `
      <div class="state-message">
        <div class="state-message__icon">⚠️</div>
        <div class="state-message__title">Failed to load releases</div>
        <div class="state-message__desc">${message}</div>
      </div>`;
  }

  function showEmpty() {
    releasesContainer.innerHTML = `
      <div class="state-message">
        <div class="state-message__icon">📭</div>
        <div class="state-message__title">No releases found</div>
        <div class="state-message__desc">The feed returned no entries. Try refreshing.</div>
      </div>`;
  }

  function renderCards() {
    if (entries.length === 0) {
      showEmpty();
      return;
    }

    countBadge.textContent = entries.length;

    releasesContainer.innerHTML = entries
      .map((e, i) => {
        const sel = i === selectedIndex ? " release-card--selected" : "";
        return `
        <article class="release-card${sel}" data-index="${i}">
          <div class="release-card__header">
            <h2 class="release-card__title">${e.title}</h2>
            <span class="release-card__date">${e.display_date}</span>
          </div>
          <div class="release-card__content">${e.content}</div>
          <div class="release-card__actions">
            <a class="release-card__link" href="${e.link}" target="_blank" rel="noopener">
              View full note ↗
            </a>
          </div>
        </article>`;
      })
      .join("");

    // Attach click handlers
    document.querySelectorAll(".release-card").forEach((card) => {
      card.addEventListener("click", (ev) => {
        // Don't toggle selection when clicking links
        if (ev.target.closest("a")) return;
        const idx = parseInt(card.dataset.index, 10);
        selectCard(idx);
      });
    });

    updateTweetBar();
  }

  function selectCard(idx) {
    selectedIndex = selectedIndex === idx ? -1 : idx;
    renderCards();
  }

  function updateTweetBar() {
    if (selectedIndex >= 0 && selectedIndex < entries.length) {
      const entry = entries[selectedIndex];
      tweetPreview.innerHTML = `<strong>Selected:</strong> ${truncate(entry.title, 80)}`;
      tweetBar.classList.add("tweet-bar--visible");
      tweetBtn.onclick = () => {
        window.open(buildTweetUrl(entry), "_blank", "width=600,height=400");
      };
    } else {
      tweetBar.classList.remove("tweet-bar--visible");
    }
  }

  // ── Data Fetching ─────────────────────────────────────────

  async function fetchReleases() {
    if (isLoading) return;
    isLoading = true;
    refreshBtn.disabled = true;
    refreshLabel.textContent = "Refreshing…";
    refreshSpinner.style.display = "block";
    selectedIndex = -1;
    tweetBar.classList.remove("tweet-bar--visible");

    showSkeleton();

    try {
      const res = await fetch("/api/releases");
      const data = await res.json();

      if (!data.ok) {
        showError(data.error || "Unknown server error");
        return;
      }

      entries = data.entries;
      renderCards();
    } catch (err) {
      showError("Network error — please check your connection.");
    } finally {
      isLoading = false;
      refreshBtn.disabled = false;
      refreshLabel.textContent = "Refresh";
      refreshSpinner.style.display = "none";
    }
  }

  // ── Events ────────────────────────────────────────────────
  refreshBtn.addEventListener("click", fetchReleases);
  deselectBtn.addEventListener("click", () => {
    selectedIndex = -1;
    renderCards();
  });

  // ── Init ──────────────────────────────────────────────────
  fetchReleases();
})();
