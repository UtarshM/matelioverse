import { Product } from '@/types';
import { CURATED_PRODUCTS } from './curatedProducts';

/**
 * Our own brands. Everything else we sell is in data/appCatalogue.json.
 * The older products of other brands are hidden: their prices were not real.
 */
export const PRODUCTS: Product[] = CURATED_PRODUCTS.filter((p) => p.isPrivateLabel);
