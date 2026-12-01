import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validatePostImages } from '../../lib/post-images.mjs';

test('legacy text-only posts remain valid', () => {
  assert.doesNotThrow(() => validatePostImages({ code: 'legacy', slug: 'old-post' }));
});

test('image metadata requires safe local existing assets and preserves order', () => {
  const root = mkdtempSync(join(tmpdir(), 'savvy-post-images-'));
  try {
    const folder = join(root, 'public/posts/test-post');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, '01.webp'), 'fixture');
    writeFileSync(join(folder, '02.webp'), 'fixture');
    const image = { src: '/posts/test-post/01.webp', alt: '店家圖卡', width: 1080, height: 1350 };
    const post = { code: 'test', slug: 'test-post', images: [image, { ...image, src: '/posts/test-post/02.webp' }] };
    const before = JSON.stringify(post);
    validatePostImages(post, root);
    assert.equal(JSON.stringify(post), before);
    for (const images of [[], null, [null], [image, image], [{ ...image, alt: '' }],
      [{ ...image, width: 0 }], [{ ...image, height: 1.5 }],
      [{ ...image, src: 'https://external.example/photo.webp' }],
      [{ ...image, src: '/posts/test-post/../other.webp' }],
      [{ ...image, src: '/posts/test-post/%2e%2e.webp' }],
      [{ ...image, src: '/posts/another-post/01.webp' }],
      [{ ...image, src: '/posts/test-post/missing.webp' }]]) {
      assert.throws(() => validatePostImages({ ...post, images }, root), /post image/i);
    }
    writeFileSync(join(root, 'outside.webp'), 'private');
    symlinkSync(join(root, 'outside.webp'), join(folder, 'outside.webp'));
    assert.throws(() => validatePostImages({ ...post, images: [{ ...image, src: '/posts/test-post/outside.webp' }] }, root), /unsafe/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});
