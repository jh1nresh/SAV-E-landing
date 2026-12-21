import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync, mkdirSync } from 'node:fs';

const posts = readdirSync('content/threads').map(name => JSON.parse(readFileSync(`content/threads/${name}`, 'utf8')));
const illustrated = posts.filter(post => post.images?.length);
const origin = 'https://savvy.jeezlabs.io';

test('published galleries expose every local image in HTML, metadata and Markdown', async ({ request }) => {
  for (const post of illustrated) {
    const path = `/zh-tw/posts/${post.slug}`;
    const html = await (await request.get(path)).text();
    const md = await (await request.get(path + '.md')).text();
    const api = await (await request.get('/api/public/content', { params: { path } })).json();
    let previous = -1;
    for (const image of post.images) {
      const index = html.indexOf(`src="${image.src}"`);
      expect(index).toBeGreaterThan(previous);
      previous = index;
      expect(html).toContain(origin + image.src);
      expect(md).toContain(`](${origin}${image.src})`);
      expect(api.markdown).toContain(`](${origin}${image.src})`);
      const asset = await request.get(image.src);
      expect(asset.status()).toBe(200);
      expect(asset.headers()['content-type']).toMatch(/^image\//);
      for (const method of ['GET', 'HEAD']) {
        const imageOnly = await request.fetch(image.src, { method, headers: { Accept: 'image/webp,image/png,image/jpeg' } });
        expect(imageOnly.status()).toBe(200);
        expect(imageOnly.headers()['content-type']).toMatch(/^image\//);
      }
    }
    expect(html).toContain('property="og:image"');
  }
});

for (const width of [390, 1280]) {
  test(`gallery images are uncropped and keyboard reachable at ${width}px`, async ({ page, browserName }, testInfo) => {
    test.skip(!illustrated.length, 'No gallery content in this infrastructure-only slice.');
    const post = illustrated[0];
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/zh-tw/posts/${post.slug}`);
    const track = page.getByRole('region', { name: '貼文圖片，可左右捲動' });
    await expect(track.locator('img')).toHaveCount(post.images.length);
    const first = track.locator('img').first();
    await expect(first).toHaveJSProperty('naturalWidth', post.images[0].width);
    const geometry = await first.evaluate((img: HTMLImageElement) => ({ width: img.clientWidth, height: img.clientHeight, ratio: img.naturalWidth / img.naturalHeight }));
    expect(Math.abs(geometry.width / geometry.height - geometry.ratio)).toBeLessThan(.01);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await track.focus();
    // macOS WebKit uses Option-Tab to include links in keyboard navigation.
    const nextLink = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press(nextLink);
    await expect(track.locator('a').first()).toBeFocused();
    for (let i = 1; i < post.images.length; i++) await page.keyboard.press(nextLink);
    await expect(track.locator('a').last()).toBeFocused();
    if (await track.evaluate(el => el.scrollWidth > el.clientWidth)) {
      await expect.poll(() => track.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    }
    await expect(track.locator('img').last()).toHaveJSProperty('naturalWidth', post.images.at(-1).width);
    await track.locator('a').first().focus();
    mkdirSync('guide-screenshots', { recursive: true });
    await page.screenshot({ path: `guide-screenshots/post-gallery-${width}-${testInfo.project.name}.png`, fullPage: false });
    await track.locator('a').first().click();
    await expect(page).toHaveURL(new RegExp(post.images[0].src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'));
  });
}

test('original images remain available with JavaScript disabled', async ({ browser, baseURL }) => {
  test.skip(!illustrated.length, 'No gallery content in this infrastructure-only slice.');
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    const post = illustrated[0];
    await page.goto(`/zh-tw/posts/${post.slug}`);
    await expect(page.locator('.post-gallery img')).toHaveCount(post.images.length);
    await page.locator('.post-gallery a').last().click();
    expect(new URL(page.url()).pathname).toBe(post.images.at(-1).src);
  } finally { await context.close(); }
});


test('legacy coffee PNG links redirect to WebP for GET and HEAD image requests', async ({ request }) => {
  for (let index = 1; index <= 12; index++) {
    const base = `/posts/taipei-coffee-festival-top-10/${String(index).padStart(2, '0')}`;
    for (const method of ['GET', 'HEAD']) {
      const redirect = await request.fetch(`${base}.png`, {
        method, maxRedirects: 0, headers: { Accept: 'image/webp,image/png,image/jpeg' },
      });
      expect(redirect.status()).toBe(308);
      expect(new URL(redirect.headers().location, origin).pathname).toBe(`${base}.webp`);
      const image = await request.fetch(`${base}.png`, {
        method, headers: { Accept: 'image/webp,image/png,image/jpeg' },
      });
      expect(image.status()).toBe(200);
      expect(image.headers()['content-type']).toMatch(/^image\/webp/);
    }
  }
});

test('gallery hover keeps reduced-motion readers stationary', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/zh-tw/posts/taipei-coffee-festival-top-10');
  const card = page.locator('.post-gallery a').first();
  await card.hover();
  await expect(card).toHaveCSS('transform', 'none');
  const transition = await card.evaluate(el => getComputedStyle(el).transitionProperty);
  expect(transition).not.toMatch(/transform|all/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(card).not.toHaveCSS('transform', 'none');
});

test('travel gallery shows two unsliced cards on desktop with working prev/next controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/zh-tw/travel/taipei-dec-2026-exhibitions');

  const column = page.locator('.reading-copy');
  const gallery = page.locator('.post-gallery');
  const track = page.getByRole('region', { name: '攻略圖卡，可左右捲動' });
  const cards = track.locator('ol > li');

  await expect(cards).toHaveCount(8);

  // Gallery aligns flush with the article column (no leaked global section padding).
  const [columnBox, galleryBox, trackBox, firstBox, secondBox] = await Promise.all([
    column.boundingBox(),
    gallery.boundingBox(),
    track.boundingBox(),
    cards.nth(0).boundingBox(),
    cards.nth(1).boundingBox(),
  ]);
  expect(Math.abs(galleryBox!.x - columnBox!.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(galleryBox!.width - columnBox!.width)).toBeLessThanOrEqual(2);

  // Both card #1 and card #2 fit completely inside the visible track without slicing card #2.
  expect(firstBox!.x).toBeGreaterThanOrEqual(trackBox!.x - 1);
  expect(secondBox!.x + secondBox!.width).toBeLessThanOrEqual(trackBox!.x + trackBox!.width + 1);

  // Prev / Next buttons navigate across card pairs cleanly.
  const prev = gallery.getByRole('button', { name: '上一組圖卡' });
  const next = gallery.getByRole('button', { name: '下一組圖卡' });
  await expect(prev).toBeDisabled();
  await expect(next).toBeEnabled();

  await next.click();
  await expect.poll(() => track.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
  await expect(prev).toBeEnabled();
  await expect(gallery.locator('.post-gallery-status')).toHaveText('03 / 08');
  const [thirdBox, fourthBox] = await Promise.all([cards.nth(2).boundingBox(), cards.nth(3).boundingBox()]);
  expect(Math.abs(thirdBox!.x - trackBox!.x)).toBeLessThanOrEqual(6);
  expect(fourthBox!.x + fourthBox!.width).toBeLessThanOrEqual(trackBox!.x + trackBox!.width + 1);

  await prev.click();
  await expect.poll(() => track.evaluate(el => el.scrollLeft)).toBe(0);
  await expect(prev).toBeDisabled();
  await expect(gallery.locator('.post-gallery-status')).toHaveText('01 / 08');
});
