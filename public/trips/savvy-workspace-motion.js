(() => {
  const page = document.documentElement;
  const themeSwitch = document.querySelector('.theme-switch');
  const mobileThemeToggle = document.querySelector('[data-toggle-theme]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function syncThemeSwitch() {
    const isDark = page.dataset.theme === 'dark';
    if (themeSwitch) themeSwitch.setAttribute('aria-checked', String(isDark));
    const mobileIcon = mobileThemeToggle?.querySelector('[aria-hidden="true"]');
    if (mobileIcon) mobileIcon.textContent = isDark ? '☀' : '☾';
  }
  function syncThemeMeta(theme) {
    const color = theme === 'dark' ? '#0a0a09' : '#faf9f4';
    document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
      meta.setAttribute('content', color);
    });
  }
  function toggleTheme() {
    const next = page.dataset.theme === 'dark' ? 'light' : 'dark';
    page.dataset.theme = next;
    syncThemeMeta(next);
    syncThemeSwitch();
    try {
      localStorage.setItem('savvy.workspace.theme', next);
    } catch {}
  }
  syncThemeSwitch();
  syncThemeMeta(page.dataset.theme);
  themeSwitch?.addEventListener('click', toggleTheme);
  mobileThemeToggle?.addEventListener('click', toggleTheme);
  window.addEventListener('storage', event => {
    if (event.key !== 'savvy.workspace.theme') return;
    page.dataset.theme = event.newValue === 'dark' ? 'dark' : 'light';
    syncThemeMeta(page.dataset.theme);
    syncThemeSwitch();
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
    submitting: {
      'zh-Hant': "正在寄出 TestFlight 邀請與預購連結…",
      'zh-Hans': "正在发送 TestFlight 邀请与预订链接…",
      en: "Sending your TestFlight invite…",
      ja: "TestFlight 招待リンクを送信しています…",
      ko: "TestFlight 초대 링크를 보내는 중…",
    },
    confirmed: {
      'zh-Hant': "已寄出 iOS TestFlight 試用邀請與 App Store 預購連結，請查看信箱。",
      'zh-Hans': "已发送 iOS TestFlight 试用邀请与 App Store 预订链接，请查收邮件。",
      en: "Your iOS TestFlight invite & App Store pre-order link are on the way.",
      ja: "iOS TestFlight 招待と App Store 予約リンクをメールでお送りしました。",
      ko: "iOS TestFlight 초대 및 App Store 사전 예약 링크를 이메일로 보냈습니다.",
    },
    confirmation_pending: {
      'zh-Hant': "已收到報名。暫時無法確認寄信結果，你可以稍後重試。",
      'zh-Hans': "已收到报名。暂时无法确认发信结果，你可以稍后重试。",
      en: "We received your signup. We couldn’t confirm the email status. You can try again later.",
      ja: "登録は受け付けましたが、確認メールの送信状況を確認できませんでした。しばらくしてからもう一度お試しください。",
      ko: "신청이 접수되었으나 확인 이메일 발송 상태를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    },
    confirmation_unknown: {
      'zh-Hant': "已收到報名。如果沒收到確認信，請聯絡 Savvy。",
      'zh-Hans': "已收到报名。如果没收到确认邮件，请联系 Savvy。",
      en: "We received your signup. Contact Savvy if you didn’t receive a confirmation email.",
      ja: "登録は受け付けました。確認メールが届かない場合は Savvy までお問い合わせください。",
      ko: "신청이 접수되었습니다. 확인 이메일을 받지 못하셨다면 Savvy에 문의해 주세요.",
    },
    preview: {
      'zh-Hant': "已完成本機測試，沒有寄出 Email。",
      'zh-Hans': "已完成本地测试，没有发送 Email。",
      en: "Local test complete. No email was sent.",
      ja: "ローカルテストが完了しました。メールは送信されていません。",
      ko: "로컬 테스트가 완료되었습니다. 이메일은 발송되지 않았습니다.",
    },
    invalid: {
      'zh-Hant': "請確認 Email 格式後再送出。",
      'zh-Hans': "请确认 Email 格式后再提交。",
      en: "Check your email address and try again.",
      ja: "メールアドレスの形式をご確認のうえ、もう一度お試しください。",
      ko: "이메일 주소 형식을 확인한 후 다시 시도해 주세요.",
    },
    slow_down: {
      'zh-Hant': "提交次數過多，請稍候一分鐘再試。",
      'zh-Hans': "提交次数过多，请稍候一分钟再试。",
      en: "Too many attempts. Please try again in a minute.",
      ja: "送信回数が多すぎます。1分ほど待ってからもう一度お試しください。",
      ko: "요청이 너무 많습니다. 1분 후 다시 시도해 주세요.",
    },
    unavailable: {
      'zh-Hant': "暫時無法完成報名，請稍後再試。",
      'zh-Hans': "暂时无法完成报名，请稍后再试。",
      en: "We couldn’t complete the signup. Please try again later.",
      ja: "現在登録を完了できません。しばらくしてからもう一度お試しください。",
      ko: "지금은 신청을 완료할 수 없습니다. 잠시 후 다시 시도해 주세요.",
    },
  };
  function report(state) {
    const messages = feedback[state] || feedback.unavailable;
    waitlistStatus.textContent = messages[page.lang] || messages['zh-Hant'];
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
        if (['en', 'zh-Hans', 'ja', 'ko'].includes(page.lang)) payload.lang = page.lang;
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
