// "Homepage fog", exported from the Shaders editor (saved shader 4753995).
// Near-black page, faint wisps of white fog, film grain on top. Layer ids match the editor's, so
// props tuned there can be copied back over one to one. The glowing screen edge is CSS (AskOrb).
import type { PresetConfig } from 'shaders/js';

export const fog: PresetConfig = {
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
			// Additive and very faint: in linear light 0.03 already reads as a visible lift over black.
			type: 'FractalNoise',
			id: 'idmx7c0ysj1xbby4vgs', // Fog
			props: {
				blendMode: 'linearDodge',
				contrast: 0.6,
				octaves: 5,
				opacity: 0.03,
				speed: 0.04,
				// Black for the lower half of the noise, so only its peaks turn into wisps.
				stops: [
					{ color: '#000000', position: 0 },
					{ color: '#000000', position: 0.5 },
					{ color: '#ffffff', position: 1 },
				],
				transform: { scale: 2.5 },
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

