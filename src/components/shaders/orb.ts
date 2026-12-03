// "Voice orb — eclipse, glow over moon", exported from the Shaders editor (saved shader 4754004).
// A black moon whose rim glows white, the glow bleeding softly over the disc's edge, and a corona
// fading to nothing before the canvas edge so the canvas sits on the page unseen. The disc spans
// the middle 60% of the canvas. Layer ids match the editor's.
import type { PresetConfig } from 'shaders/js';

const ECHO = 'idmx7b7zv6h9wsx7ukc';
const EDGE = 'idmx7d0kar6at0pwrrv';
const ECLIPSE = 'idmx7cj38hwfnjnat1p';
const CORONA_FADE = 'idmx7cllby4q636xp1t';

export const orb: PresetConfig = {
	components: [
		{
			// Mask only: fades the corona out towards the canvas edge.
			type: 'Circle',
			id: CORONA_FADE, // Corona fade
			props: { softness: 0.3, visible: false },
		},
		{
			// Lights ring the disc just outside its rim, each lighting the arc that faces it; their uneven
			// strengths are what break the corona into beads instead of a smooth halo.
			type: 'Irradiance',
			id: ECLIPSE, // Eclipse
			props: {
				bodyLight: 0,
				// Kept low: at full strength this draws a crisp outline, a hard edge the ring is there to avoid.
				core: 0.3,
				edgeSoftness: 0.02,
				lightHeight: 0.3,
				lightRange: 0.35,
				lights: [
					{ color: '#ffffff', position: { x: 0.25, y: 0.26 }, intensity: 6 },
					{ color: '#ffffff', position: { x: 0.52, y: 0.14 }, intensity: 2 },
					{ color: '#e8eef5', position: { x: 0.86, y: 0.42 }, intensity: 1.6 },
					{ color: '#ffffff', position: { x: 0.76, y: 0.77 }, intensity: 3.2 },
					{ color: '#e8eef5', position: { x: 0.43, y: 0.87 }, intensity: 1.2 },
					{ color: '#ffffff', position: { x: 0.13, y: 0.57 }, intensity: 2.6 },
				],
				maskSource: CORONA_FADE,
				reach: 0.7,
				shadowSoftness: 0.25,
				shape: { type: 'sphere3D', radius: 0.3 },
				shapeSdfUrl: '',
				shapeType: 'sphere3D',
				wrap: 0.35,
			},
		},
		{
			// A second, empty lens: invisible at rest; while thinking it slides out from behind the moon
			// as a glassy crescent.
			type: 'Glass',
			id: ECHO, // Echo orb
			props: {
				aberration: 0.05,
				edgeSoftness: 0.04,
				fresnel: 0.4,
				fresnelColor: '#dfe6ee',
				fresnelSoftness: 0.15,
				highlight: 1.2,
				highlightSoftness: 0.3,
				innerZoom: 1.1,
				lightAngle: 225,
				opacity: 0,
				refraction: 1.2,
				shape: { type: 'sphere3D', radius: 0.3 },
				shapeSdfUrl: '',
				shapeType: 'sphere3D',
				thickness: 0.3,
			},
		},
		{
			// Under the ring and the bloom, so their light spills over its edge and no hard line remains.
			type: 'Circle',
			id: 'idmx7cmj0kleepl6njx', // Moon
			props: { color: '#000000', radius: 0.6 },
		},
		{
			// A feathered white band on the rim, glowing both into the moon and out into the corona. Its
			// own softness does the blurring; a Blur pass looked the same at twice the cost.
			type: 'Ring',
			id: EDGE, // Glowing edge
			props: { color: '#ffffff', radius: 0.3, thickness: 0.045, softness: 0.085 },
		},
		{
			// Strong but tight: AgX squeezes highlights, so the rim needs the push to burn white.
			type: 'Glow',
			id: 'idmx7b2fnciozk2ds6v', // Bloom
			props: { intensity: 10, size: 5, threshold: 0.25 },
		},
	],
};

export const orbOptions = { toneMapping: 'agx' } as const;

export interface Track<T> {
	codeId: string;
	prop: string;
	keyframes: { time: number; value: T; cubicBezier?: [number, number, number, number] }[];
}

// The editor's "Thinking" animation: one 1.6 s cycle that starts and ends at rest. Opacity peaks
// at 0.95 on purpose: exactly 1 takes another render path and would rebuild the shader.
export const thinking = {
	duration: 1.6,
	opacity: {
		codeId: ECHO,
		prop: 'opacity',
		keyframes: [
			{ time: 0, value: 0 },
			{ time: 0.25, value: 0.95, cubicBezier: [0, 0, 0.58, 1] },
			{ time: 1.3, value: 0.95, cubicBezier: [0, 0, 1, 1] },
			{ time: 1.6, value: 0, cubicBezier: [0.42, 0, 1, 1] },
		],
	} satisfies Track<number>,
	center: {
		codeId: ECHO,
		prop: 'center',
		keyframes: [
			{ time: 0, value: { x: 0.5, y: 0.5 } },
			{ time: 0.8, value: { x: 0.41, y: 0.57 }, cubicBezier: [0.42, 0, 0.58, 1] },
			{ time: 1.6, value: { x: 0.5, y: 0.5 }, cubicBezier: [0.42, 0, 0.58, 1] },
		],
	} satisfies Track<{ x: number; y: number }>,
};

// The editor's "Pulse" animation: two uneven breaths of the glowing edge, a deeper one and then a
// shallower one, so it never ticks like a metronome. A ring can't take a driver, so the page loops it.
export const pulse = {
	duration: 7,
	tracks: [
		{
			codeId: EDGE,
			prop: 'thickness',
			keyframes: [
				{ time: 0, value: 0.045 },
				{ time: 2.2, value: 0.054, cubicBezier: [0.42, 0, 0.58, 1] },
				{ time: 3.8, value: 0.047, cubicBezier: [0.42, 0, 0.58, 1] },
				{ time: 5.2, value: 0.051, cubicBezier: [0.42, 0, 0.58, 1] },
				{ time: 7, value: 0.045, cubicBezier: [0.42, 0, 0.58, 1] },
			],
		},
		{
			codeId: EDGE,
			prop: 'softness',
			keyframes: [
				{ time: 0, value: 0.085 },
				{ time: 2.2, value: 0.093, cubicBezier: [0.42, 0, 0.58, 1] },
				{ time: 3.8, value: 0.087, cubicBezier: [0.42, 0, 0.58, 1] },
				{ time: 5.2, value: 0.09, cubicBezier: [0.42, 0, 0.58, 1] },
				{ time: 7, value: 0.085, cubicBezier: [0.42, 0, 0.58, 1] },
			],
		},
	] satisfies Track<number>[],
};

// The editor's "Drift" animation: the eclipse layer turns once in 29 s at an uneven pace, so its
// bright side wanders around the rim. The easing slows near each key without stopping, and 29 s
// against Pulse's 7 s means the two only line up every 203 s, so the motion never visibly repeats.
const WANDER = [0.35, 0.15, 0.65, 0.85] as [number, number, number, number];
export const drift = {
	duration: 29,
	tracks: [
		{
			codeId: ECLIPSE,
			prop: 'transform.rotation',
			keyframes: [
				{ time: 0, value: 0 },
				{ time: 7, value: 48, cubicBezier: WANDER },
				{ time: 12, value: 70, cubicBezier: WANDER },
				{ time: 18, value: 175, cubicBezier: WANDER },
				{ time: 23, value: 215, cubicBezier: WANDER },
				{ time: 29, value: 360, cubicBezier: WANDER },
			],
		},
	] satisfies Track<number>[],
};
