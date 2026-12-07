(() => {
  const page = document.documentElement;
  const themeSwitch = document.querySelector('.theme-switch');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function syncThemeSwitch() {
    if (customElements.get('sakuga-toggle')) {
      themeSwitch.checked = page.dataset.theme === 'dark';
    }
  }
  function syncThemeMeta(theme) {
    const color = theme === 'dark' ? '#0a0a09' : '#faf9f4';
    document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
      meta.setAttribute('content', color);
    });
  }
  syncThemeSwitch();
  syncThemeMeta(page.dataset.theme);
  customElements.whenDefined?.('sakuga-toggle').then(syncThemeSwitch);
  themeSwitch.addEventListener('change', () => {
    page.dataset.theme = themeSwitch.checked ? 'dark' : 'light';
    syncThemeMeta(page.dataset.theme);
    try {
      localStorage.setItem('savvy.workspace.theme', page.dataset.theme);
    } catch {}
  });
  window.addEventListener('storage', event => {
    if (event.key !== 'savvy.workspace.theme') return;
    page.dataset.theme = event.newValue === 'dark' ? 'dark' : 'light';
    syncThemeMeta(page.dataset.theme);
    if (customElements.get('sakuga-toggle')) themeSwitch.checked = page.dataset.theme === 'dark';
  });

  const waitlist = document.querySelector('.waitlist-dialog');
  const waitlistForm = waitlist.querySelector('form');
  const waitlistStatus = waitlist.querySelector('[role="status"]');
  let email = waitlistForm.querySelector('#waitlist-email');
  if (customElements.get('sakuga-input')) {
    const field = document.createElement('sakuga-input');
    for (const { name, value } of email.attributes) field.setAttribute(name, value);
    field.className = 'waitlist-email';
    field.setAttribute('label', 'Email');
    email.replaceWith(field);
    email = field;
  }

  // A modal is above document-level canvases, so put the effects layer in it.
  function placeEffects(target) {
    const canvas = document.querySelector('canvas.sakuga-fx');
    if (canvas && canvas.parentNode !== target) target.append(canvas);
  }
  function isEarlyAccessEntry() {
    return location.pathname.replace(/\/+$/, '') === '/earlyaccess' || location.hash === '#earlyaccess';
  }
  function openWaitlist() {
    if (!waitlist.open) waitlist.showModal();
    email.focus();
    placeEffects(waitlist);
  }
  document.addEventListener('click', event => {
    if (!event.target.closest('[data-open-waitlist]')) return;
    openWaitlist();
  });
  function syncEarlyAccessModal() {
    if (isEarlyAccessEntry()) openWaitlist();
  }
  if (document.readyState === 'complete') {
    syncEarlyAccessModal();
  } else {
    document.addEventListener('DOMContentLoaded', syncEarlyAccessModal, { once: true });
  }
  window.addEventListener('hashchange', syncEarlyAccessModal);
  // Keep native buttons if the optional effects script fails to load.
  function enhanceButton(button, variant) {
    if (!customElements.get('sakuga-button')) return button;
    const effect = document.createElement('sakuga-button');
    for (const { name, value } of button.attributes) effect.setAttribute(name, value);
    effect.setAttribute('variant', variant);
    effect.textContent = button.textContent;
    button.replaceWith(effect);
    return effect;
  }
  const close = enhanceButton(waitlist.querySelector('.waitlist-close'), 'secondary');
  const submit = enhanceButton(waitlistForm.querySelector('[type="submit"]'), 'primary');
  let closeTimer;
  close.addEventListener('click', () => {
    if (reduced.matches || close.localName === 'button') return waitlist.close();
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => waitlist.close(), 210);
  });
  const feedback = {
    submitting: ["正在提交報名…", "Submitting your signup…"],
    confirmed: ["已收到報名。開放試用時，我們會寄信通知你。", "You’re signed up. We’ll email you when early access opens."],
    confirmation_pending: ["已收到報名。暫時無法確認寄信結果，你可以稍後重試。", "We received your signup. We couldn’t confirm the email status. You can try again later."],
    confirmation_unknown: ["已收到報名。如果沒收到確認信，請聯絡 Savvy。", "We received your signup. Contact Savvy if you didn’t receive a confirmation email."],
    preview: ["已完成本機測試，沒有寄出 Email。", "Local test complete. No email was sent."],
    invalid: ["請確認 Email 格式後再送出。", "Check your email address and try again."],
    slow_down: ["提交次數過多，請稍候一分鐘再試。", "Too many attempts. Please try again in a minute."],
    unavailable: ["暫時無法完成報名，請稍後再試。", "We couldn’t complete the signup. Please try again later."],
  };
  function report(state) {
    waitlistStatus.textContent = feedback[state][page.lang === 'en' ? 1 : 0];
  }
  waitlistForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    report('submitting');
    try {
      const payload = { email: new FormData(waitlistForm).get('email') };
      if (isEarlyAccessEntry()) {
        payload.guideSlug = 'earlyaccess';
        if (page.lang === 'en') payload.lang = 'en';
      }
      const response = await fetch(waitlistForm.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30_000)
      });
      const result = await response.json();
      const state = Object.hasOwn(feedback, result.state) ? result.state : 'unavailable';
      report(state);
      if (state === 'confirmed' || state === 'preview') {
        waitlistForm.reset();
        if (waitlist.open && !reduced.matches) submit.done?.();
      }
    } catch {
      report('unavailable');
    } finally {
      submit.disabled = false;
    }
  });
  waitlist.addEventListener('close', () => {
    clearTimeout(closeTimer);
    placeEffects(document.body);
    if (isEarlyAccessEntry()) {
      const nextHash = location.hash === '#earlyaccess' ? '' : location.hash;
      history.replaceState(null, '', '/' + location.search + nextHash);
    }
    if (!submit.disabled) {
      waitlistForm.reset();
      waitlistStatus.textContent = '';
    }
  });
  waitlistForm.addEventListener('input', () => placeEffects(waitlist));
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !event.target.matches('sakuga-input')) return;
    const form = event.target.closest('.waitlist-form, .ws-form form');
    if (!form) return;
    event.preventDefault();
    if (form === waitlistForm && submit.disabled) return;
    if (form === waitlistForm && email.shadowRoot?.querySelector('input')?.validity.valid && !reduced.matches) submit.impact?.();
    form.requestSubmit();
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || waitlist.open) return;
    for (const tip of document.querySelectorAll('.waitlist-tooltip')) tip.hide?.();
  });

  const fx = window.SakugaFX;
  if (!fx) return;

  document.querySelectorAll('.shell-social a').forEach(link => {
    link.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || reduced.matches) return;
      const { x, y } = fx.at(link, .73, .28);
      fx.kira(x, y, { r: 6, life: .28 });
    });
  });

  // Refined Monochrome Ink ripple + subtle stamp pulse on control interactions.
  function primaryImpact({x, y}, large = false) {
    if (reduced.matches) return;
    const edge = large ? 32 : 20;
    x = fx.clamp(x - scrollX, edge, Math.max(edge, innerWidth - edge)) + scrollX;
    y = fx.clamp(y - scrollY, 18, Math.max(18, innerHeight - 24)) + scrollY;
    fx.ring(x, y, { rx: large ? 26 : 18, ry: large ? 26 : 18, life: large ? .3 : .24, w: large ? 1.6 : 1.3 });
    fx.burst(x, y, { r: large ? 18 : 12, life: large ? .28 : .22 });
    if (large) {
      fx.ticks(x + 8, y - 8, { n: 2, r: 6, len: 7, dir: -.8, life: .22 });
    }
  }
  window.savvyPrimaryImpact = primaryImpact;

  const languageSelect = document.querySelector('#workspace-language');
  languageSelect.addEventListener('pointerdown', () => {
    if (reduced.matches) return;
    const {x, y} = fx.at(languageSelect, .88, .12);
    fx.ticks(x, y - 2, { n: 2, r: 6, len: 7, life: .22 });
  });

  const actionSelector = '.shellbar, #workspace, .shellfoot, .waitlist-dialog';
  const pressAnimations = new WeakMap();
  let linkNavigationTimer;
  document.addEventListener('click', event => {
    if (reduced.matches || !(event.target instanceof Element)) return;
    const control = event.target.closest('button, a[href], summary, [role="button"]');
    if (!control?.closest(actionSelector) || control.matches(':disabled, [aria-disabled="true"]')) return;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    clearTimeout(linkNavigationTimer);
    if (control.closest('.workspace-tabs:defined') || event.composedPath().some(node => node.localName === 'sakuga-button')) return;
    const bounds = control.getBoundingClientRect();
    const usePointer = event.detail > 0 && (bounds.width > 200 || bounds.height > 100);
    const x = usePointer ? event.clientX : bounds.left + bounds.width * .67;
    const y = usePointer ? event.clientY : bounds.top + bounds.height * .52;
    const strong = control.matches('.app-download, .trip-create, .trip-spot, .trip-mini, .trip-tools button, .ws-btn, .col-ws-add, .journey-ws-save');
    const paint = () => primaryImpact({ x: x + scrollX, y: y + scrollY }, strong);

    if (bounds.width < 220 && bounds.height < 90 && control.animate && getComputedStyle(control).display !== 'inline') {
      pressAnimations.get(control)?.cancel();
      pressAnimations.set(control, control.animate([
        { scale: '0.97' }, { scale: '1' }
      ], { duration: 150, easing: 'cubic-bezier(.23, 1, .32, 1)' }));
    }

    const href = control.getAttribute('href');
    if (href?.startsWith('#') && href !== location.hash && !control.hasAttribute('target')) {
      // The workspace scrolls to the top on hash navigation. Paint after that scroll.
      const finish = () => {
        clearTimeout(fallback);
        window.removeEventListener('hashchange', finish);
        paint();
      };
      const fallback = setTimeout(finish, 100);
      window.addEventListener('hashchange', finish, { once: true });
    } else {
      paint();
    }

  }, { capture: true });

  document.addEventListener('click', event => {
    if (reduced.matches || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
        !(event.target instanceof Element)) return;
    const link = event.target.closest('a[href]:not([download])');
    if (!link?.closest(actionSelector) || link.closest('.workspace-tabs:defined') ||
        (link.target && link.target !== '_self') || link.getAttribute('href').startsWith('#') ||
        !['https:', 'http:'].includes(link.protocol)) return;
    // Keep the subtle ink ripple visible before a same-tab document navigation.
    event.preventDefault();
    linkNavigationTimer = setTimeout(() => location.assign(link.href), 140);
  });

  const notices = '.col-ws-status, .journey-ws-hint[role="status"]';
  new MutationObserver(records => {
    if (reduced.matches) return;
    const notice = records
      .map(record => record.target.nodeType === Node.TEXT_NODE ? record.target.parentElement : record.target)
      .find(target => target?.matches(notices) && target.textContent.trim());
    if (!notice) return;
    const { x, y } = fx.at(notice, .08, .4);
    fx.ticks(x - 6, y, { n: 2, r: 4, len: 8, dir: Math.PI, life: .22 });
  }).observe(document.querySelector('#workspace'), { subtree: true, childList: true, characterData: true });

  document.addEventListener('change', event => {
    if (reduced.matches || !event.target.matches('#workspace :is(select, input[type="checkbox"], input[type="radio"], input[type="range"]), #workspace-language')) return;
    primaryImpact(fx.at(event.target, .85, .45));
  }, { capture: true });
})();
