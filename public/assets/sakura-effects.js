// Enrich native controls without changing links, forms or keyboard behavior.
(() => {
  const root = document.documentElement;
  if (root.hasAttribute("data-sakura-static")) {
    const themeKey = "savvy.workspace.theme";
    const applyTheme = theme => {
      root.dataset.theme = theme === "dark" ? "dark" : "light";
      const color = theme === "dark" ? "#0a0a09" : "#faf9f4";
      document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
        meta.setAttribute("content", color);
      });
    };
    let theme;
    try { theme = localStorage.getItem(themeKey); } catch {}
    if (theme === "dark" || theme === "light") applyTheme(theme);
    window.addEventListener("storage", event => {
      if (event.key === themeKey) applyTheme(event.newValue);
    });
  }

  const fx = window.SakugaFX;
  if (!fx) return;

  const ctaControls = [
    ".guide-button",
    ".test-list-launch",
    ".download-entry",
    ".booking-cta__item--primary",
    ".booking-cta__pill--primary",
    ".guide-place-ticket",
  ].join(",");

  document.addEventListener("click", event => {
    if (fx.calm || !(event.target instanceof Element)) return;
    const sourceToggle = event.target.closest(".food-sources > summary");
    const cta = !sourceToggle && event.detail > 0 ? event.target.closest(ctaControls) : null;
    const control = sourceToggle || cta;
    if (!control || control.matches(":disabled")) return;
    const point = fx.at(control, 0.8, 0);
    fx.ticks(point.x - 6, point.y - 4, { dir: -1.05, n: 3, r: 5, len: 9, fan: 0.36, life: 0.22 });
    if (cta && cta.matches(".guide-button, .test-list-launch")) {
      const center = fx.at(cta);
      fx.ring(center.x, center.y, { rx: 22, ry: 22, life: 0.26, w: 1.5 });
    }
  }, { capture: true, passive: true });
})();
