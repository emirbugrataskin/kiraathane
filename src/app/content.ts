import type { ContentLoader } from '../games/types';

/** Static game content served by GitHub Pages from `public/content/`. */
export const contentLoader: ContentLoader = {
  async load(path) {
    const response = await fetch(`${import.meta.env.BASE_URL}content/${path}`);
    if (!response.ok) throw new Error(`content/${path}: HTTP ${response.status}`);
    return (await response.json()) as unknown;
  },
};
