import { existsSync, realpathSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';

// Only committed, same-origin assets belong in the public editorial bundle.
export function validatePostImages(post, root = process.cwd()) {
  if (post.images === undefined) return;
  if (!Array.isArray(post.images) || !post.images.length || post.images.length > 20) {
    throw new Error(`Invalid post images: ${post.code}`);
  }
  const seen = new Set();
  const publicRoot = resolve(root, 'public');
  for (const image of post.images) {
    const prefix = `/posts/${post.slug}/`;
    if (!image || typeof image.src !== 'string' || !image.src.startsWith(prefix)
      || !/^[a-z0-9-]+\.(webp|png|jpg)$/.test(image.src.slice(prefix.length))
      || seen.has(image.src) || typeof image.alt !== 'string' || !image.alt.trim()
      || !Number.isInteger(image.width) || !Number.isInteger(image.height)
      || image.width < 1 || image.height < 1 || image.width > 10000 || image.height > 10000) {
      throw new Error(`Invalid post image metadata: ${post.code}`);
    }
    const file = resolve(publicRoot, '.' + image.src);
    if (!existsSync(file) || !statSync(file).isFile()
      || !realpathSync(file).startsWith(realpathSync(publicRoot) + sep)) {
      throw new Error(`Missing or unsafe post image: ${image.src}`);
    }
    seen.add(image.src);
  }
}
