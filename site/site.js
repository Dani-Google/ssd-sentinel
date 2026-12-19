(() => {
  const root = document.documentElement;
  const themeKey = "ssd-sentinel-site-theme";
  try {
    const saved = localStorage.getItem(themeKey);
    if (saved === "light" || saved === "dark") {
      root.setAttribute("data-theme", saved);
    }
  } catch {
    // A stored preference is optional; keep the page's default theme.
  }

  const themeBtn = document.getElementById("theme-toggle");
  const syncThemeLabel = () => {
    if (!themeBtn) return;
    const isLight = root.getAttribute("data-theme") === "light";
    themeBtn.textContent = isLight ? "Dark Theme" : "Light Theme";
    themeBtn.setAttribute("aria-pressed", String(isLight));
  };
  syncThemeLabel();

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      syncThemeLabel();
      try {
        localStorage.setItem(themeKey, next);
      } catch {
        // The new theme still applies on this page.
      }
    });
  }

  const navToggle = document.getElementById("nav-toggle");
  const navLinks = document.getElementById("site-nav");
  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      const open = navLinks.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
  }

  document.querySelectorAll("[data-copy]").forEach((btn) => {
    const originalLabel = btn.textContent;
    let resetTimer;
    let latestAttempt = 0;

    btn.addEventListener("click", async () => {
      const targetId = btn.getAttribute("data-copy");
      const codeEl = targetId ? document.getElementById(targetId) : null;
      if (!codeEl) return;
      const attempt = ++latestAttempt;
      try {
        await navigator.clipboard.writeText(codeEl.textContent || "");
        if (attempt !== latestAttempt) return;
        clearTimeout(resetTimer);
        btn.textContent = "Copied";
        resetTimer = setTimeout(() => {
          btn.textContent = originalLabel;
        }, 1600);
      } catch {
        if (attempt !== latestAttempt) return;
        clearTimeout(resetTimer);
        btn.textContent = "Copy manually";
      }
    });
  });
})();
