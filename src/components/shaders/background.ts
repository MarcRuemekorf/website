// The homepage background, first exported from the Shaders editor (saved shader 4753995) as "Homepage
// fog". Near-black page, a faint dot screen drifting over it, film grain on top. The page and grain
// ids match the editor's, so props tuned there can be copied back over one to one. The glowing
// screen edge is CSS (AskOrb).
import type { PresetConfig } from 'shaders/js';

const LIGHT_FIELD = 'background-light-field';

export const background: PresetConfig = {
	components: [
		{
			type: 'LinearGradient',
			id: 'idmx7c0i43tw9a4tml7', // Page
			props: {
				colorA: '#0a0a0b',
				colorB: '#0e0e10',
				colorSpace: 'oklab',
				start: { x: 0.5, y: 0 },
				end: { x: 0.5, y: 1 },
			},
		},
		{
			// A dot screen lit by a large, drifting light field, after the hero on originkit.dev. The
			// field itself is never drawn; it only sets how big each dot is, so the light shows as
			// patches of fuller dots drifting under a fine grid.
			type: 'FractalNoise',
			id: LIGHT_FIELD,
			props: {
				visible: false,
				contrast: 0.8,
				octaves: 2,
				speed: 0.12,
				stops: [
					{ color: '#000000', position: 0 },
					{ color: '#ffffff', position: 1 },
				],
				transform: { scale: 0.7 },
			},
		},
		{
			type: 'DotGrid',
			id: 'background-dots', // Dot screen
			props: {
				blendMode: 'linearDodge',
				color: '#ffffff',
				density: 140,
				dotSize: {
					type: 'map',
					source: LIGHT_FIELD,
					channel: 'luminance',
					inputMin: 0.35,
					inputMax: 0.9,
					outputMin: 0.06,
					outputMax: 0.5,
				},
				opacity: 0.02,
			},
		},
		{
			// Also hides the banding a gradient this dark would show on an 8-bit screen.
			type: 'FilmGrain',
			id: 'idmx7c23pw59e02ebbk', // Grain
			props: { animated: true, bias: 0, strength: 0.05 },
		},
	],
};
