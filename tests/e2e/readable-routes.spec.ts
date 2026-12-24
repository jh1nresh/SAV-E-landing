import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { STATION_POST_CANONICAL_REDIRECTS } from '../../lib/canonical-redirects.mjs';
const posts = readdirSync('content/threads').map(name => JSON.parse(readFileSync(`content/threads/${name}`, 'utf8')));
const origin = 'https://savvy.jeezlabs.io';

test('legacy Taipei station links go straight to the published guide', async ({ request }) => {
  const { foodStations } = JSON.parse(readFileSync('app/metro/metro.public.json', 'utf8'));
  for (const { slug } of foodStations) {
    const path = `/metro/taipei/${slug}`;
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(301);
    expect(new URL(response.headers().location, origin).pathname).toBe(`/metro/${slug}`);
  }
  for (const slug of ['dazhi', 'ntu-hospital']) {
    for (const suffix of ['', '/', '.md', '.md/']) {
      const path = `/metro/taipei/${slug.toUpperCase()}${suffix}?from=shared`;
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(301);
      const target = new URL(response.headers().location, origin);
      expect(target.pathname).toBe(`/metro/${slug}${suffix.startsWith('.md') ? '.md' : ''}`);
      expect(target.search).toBe('?from=shared');
      const guide = await request.get(target.pathname + target.search, { maxRedirects: 0 });
      expect(guide.status()).toBe(200);
      expect(guide.headers()['content-type']).toContain(suffix.startsWith('.md') ? 'text/markdown' : 'text/html');
    }
  }
  for (const slug of ['not-a-station', 'shanghai-yuyuan', 'dazhi/extra']) {
    expect((await request.get(`/metro/taipei/${slug}`, { maxRedirects: 0 })).status()).toBe(404);
  }
});

test('all post aliases redirect directly and canonical documents remain discoverable', async ({ request }) => {
  test.setTimeout(180_000);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const index = await (await request.get('/zh-tw/posts')).text();
  const mdIndex = await (await request.get('/zh-tw/posts.md')).text();
  const library = await (await request.get('/trips/library.json')).json();
  for (const post of posts) {
    const slugPath = `/zh-tw/posts/${post.slug}`;
    const metroDest = STATION_POST_CANONICAL_REDIRECTS[post.slug as keyof typeof STATION_POST_CANONICAL_REDIRECTS];
    const canonical = metroDest ?? slugPath;
    const old = `/zh-tw/posts/${post.code}`;
    for (const suffix of ['', '/', '.md', '.md/']) {
      const response = await request.get(old + suffix + '?from=threads', { maxRedirects: 0 });
      expect(response.status(), old + suffix).toBe(301);
      const location = new URL(response.headers().location, origin);
      expect(location.pathname).toBe(canonical + (suffix.startsWith('.md') ? '.md' : ''));
      expect(location.searchParams.get('from')).toBe('threads');
    }
    if (metroDest) {
      // Consolidated station-mirror posts 301 directly to their canonical /metro/[slug] hub and are omitted from sitemap.
      for (const suffix of ['', '/', '.md', '.md/']) {
        const slugRedirect = await request.get(slugPath + suffix, { maxRedirects: 0 });
        expect(slugRedirect.status(), slugPath + suffix).toBe(301);
        const location = new URL(slugRedirect.headers().location, origin);
        expect(location.pathname).toBe(metroDest + (suffix.startsWith('.md') ? '.md' : ''));
      }
      expect(sitemap).not.toContain(`<loc>${origin}${slugPath}</loc>`);
      expect(sitemap).not.toContain(`<loc>${origin}${old}</loc>`);
      expect(sitemap).toContain(`<loc>${origin}${metroDest}</loc>`);
      continue;
    }
    const html = await request.get(canonical);
    expect(html.status(), canonical).toBe(200);
    const markup = await html.text();
    expect(markup).toContain(`rel="canonical" href="${origin}${canonical}"`);
    expect(markup).toContain(`"mainEntityOfPage":"${origin}${canonical}"`);
    expect(markup).toContain(post.url);
    const markdown = await request.get(canonical + '.md');
    expect(markdown.status()).toBe(200);
    expect(await markdown.text()).toContain(post.text);
    expect(sitemap).toContain(`<loc>${origin}${canonical}</loc>`);
    expect(sitemap).not.toContain(`<loc>${origin}${old}</loc>`);
    expect(index).toContain(`href="${canonical}"`);
    expect(mdIndex).toContain(`${origin}${canonical}`);
    expect(library.find((item: { source: string }) => item.source === post.url).href).toBe(canonical);
  }
});

test('legacy clients keep Markdown, HEAD and API access without publishing duplicate URLs', async ({ request }) => {
  const old = '/zh-tw/posts/DfwsAORFaeq';
  const canonical = '/zh-tw/posts/taipei-hot-pot-top-10';
  for (const method of ['GET', 'HEAD']) {
    const response = await request.fetch(old, { method, maxRedirects: 0, headers: { Accept: 'text/markdown' } });
    expect(response.status()).toBe(301);
    expect(new URL(response.headers().location, origin).pathname).toBe(canonical);
  }
  const md = await request.get(canonical, { headers: { Accept: 'text/markdown' } });
  expect(md.headers()['content-type']).toContain('text/markdown');
  expect(await md.text()).toContain('台北｜火鍋必吃榜 10 家');
  for (const path of [old, canonical]) {
    const api = await request.get('/api/public/content', { params: { path } });
    expect(api.status()).toBe(200);
    expect((await api.json()).url).toBe(origin + canonical);
  }
  for (const path of ['/zh-tw/posts/not-a-post', '/zh-tw/posts/not-a-post.md']) {
    expect((await request.get(path)).status()).toBe(404);
  }
});

test('discover moves to the metro hub while keeping query state and guide links', async ({ request, page }) => {
  for (const suffix of ['', '/', '.md', '.md/']) {
    const response = await request.get('/discover' + suffix + '?city=shanghai&lang=en&embed=atlas', { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    const url = new URL(response.headers().location, origin);
    expect(url.pathname).toBe(suffix.startsWith('.md') ? '/metro.md' : '/metro');
    expect(url.searchParams.get('city')).toBe('shanghai');
    expect(url.searchParams.get('lang')).toBe('en');
    expect(url.searchParams.get('embed')).toBe('atlas');
  }
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).not.toContain('<loc>' + origin + '/discover</loc>');
  expect(sitemap).toContain('<loc>' + origin + '/metro</loc>');
  expect(sitemap).toContain('<loc>' + origin + '/shanghai</loc>');
  await page.goto('/metro');
  await expect(page.locator('main h1:visible')).toHaveCount(1);
  await expect(page.locator('main h1')).toHaveText('台北捷運美食');
  await expect(page.locator('.metro-search-panel')).toBeVisible();
  await expect(page.locator('#taipei a.metro-station-card[href="/metro/shuanglian"]').first()).toBeVisible();
  await page.locator('.metro-line-chips button.metro-line-chip', { hasText: '紅線' }).click();
  await expect(page.locator('.metro-search-results .metro-station-card')).not.toHaveCount(0);
  await page.locator('a.metro-city-switch-link[href="/shanghai"]').click();
  await expect(page).toHaveURL(/\/shanghai$/);
  await expect(page.locator('main h1')).toHaveText('上海地鐵美食攻略（2026）');
});


test('switching from standalone Shanghai loads the Taipei metro hub and preserves history', async ({ page }) => {
  await page.goto('/shanghai');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', origin + '/shanghai');
  await expect(page.locator('#shanghai a.metro-station-card')).toHaveCount(8);
  await page.locator('a.metro-city-switch-link[href="/metro"]').click();
  await expect(page).toHaveURL(/\/metro$/);
  await expect(page.locator('#taipei')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', origin + '/metro');
  await page.goBack();
  await expect(page).toHaveURL(/\/shanghai$/);
  await expect(page.locator('#shanghai')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', origin + '/shanghai');
});
