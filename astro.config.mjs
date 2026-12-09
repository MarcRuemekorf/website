// @ts-check

import mdx from '@astrojs/mdx';
import { defineConfig, fontProviders } from 'astro/config';

// https://astro.build/config
export default defineConfig({
	site: 'https://marcruemekorf.nl',
	integrations: [mdx()],
	// Downloaded from Google at build time and served from this site, so visitors never contact Google.
	fonts: [
		{
			provider: fontProviders.google(),
			name: 'Sora',
			cssVariable: '--font-sora',
			weights: [400, 500, 600, 700],
			subsets: ['latin'],
			fallbacks: ['system-ui', 'sans-serif'],
		},
	],
});
