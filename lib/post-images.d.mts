export interface PostImageMetadata {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface PostWithImages {
  code: string;
  slug: string;
  images?: PostImageMetadata[];
}

export function validatePostImages(post: PostWithImages, root?: string): void;
