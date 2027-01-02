import type { Product } from '@/types';

/** Raise this when product pictures change but keep their file names: browsers and phones then load the new ones. */
const VERSION = '2';

const fresh = (path: string) => `${path}?v=${VERSION}`;

export const withFreshPictures = (p: Product): Product => ({
  ...p,
  image: fresh(p.image),
  ...(p.samplePhoto && { samplePhoto: { ...p.samplePhoto, image: fresh(p.samplePhoto.image) } }),
});
