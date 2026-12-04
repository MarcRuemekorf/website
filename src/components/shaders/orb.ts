// "Voice orb — eclipse, glow over moon", exported from the Shaders editor (saved shader 4754004).
// A black moon whose rim glows white, the glow bleeding softly over the disc's edge, and a corona
// fading to nothing before the canvas edge so the canvas sits on the page unseen. The disc spans
// the middle 60% of the canvas. Layer ids match the editor's.
import type { PresetConfig } from 'shaders/js';

const EDGE = 'idmx7d0kar6at0pwrrv';
const ECLIPSE = 'idmx7cj38hwfnjnat1p';
const BLOOM = 'idmx7b2fnciozk2ds6v';
const CORONA_FADE = 'idmx7cllby4q636xp1t';
const AURA_BLUE = 'orb-aura-blue';
const AURA_PINK = 'orb-aura-pink';
const AURA_RED = 'orb-aura-red';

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
		// Two coloured glows wandering behind the moon (see `auras` below); they show only when one
		// drifts out to the rim, where the bloom picks them up. Their centres are set by the page. The
		// red one stays behind the moon until a question goes unanswered (see `miss`).
		// Large and only this soft: at softness 1 (or lower opacity) the colour fades out before it
		// clears the moon, and nothing shows at all.
		...[
			{ id: AURA_BLUE, color: '#3b9dff' },
			{ id: AURA_PINK, color: '#ff5ac8' },
			// Firmer than the others, so it comes out as a solid red rather than a haze.
			{ id: AURA_RED, color: '#ff1a1a', softness: 0.2 },
		].map(({ id, color, softness = 0.4 }) => ({
			type: 'Circle' as const,
			id,
			props: { color, radius: 0.8, softness, center: { x: 0.5, y: 0.5 }, maskSource: CORONA_FADE },
		})),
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
			id: BLOOM, // Bloom
			props: { intensity: 10, size: 5, threshold: 0.25 },
		},
	],
};

export const orbOptions = { toneMapping: 'agx' } as const;

export interface Track<T> {
	codeId: string;
	prop: string;
	keyframes: { time: number; value: T; cubicBezier?: [number, number, number, number] }[];
	// A colour track: the value (0–1) is how far the colour has mixed from the first to the second.
	colors?: [string, string];
}

// The editor's "Thinking" animation: a sped-up, deeper version of the pulse. The edge surges twice
// and the bloom flares with it, starting and ending at rest. It drives the same edge as Pulse, so the
// page holds the pulse while it plays.
const SURGE = [0, 0, 0.58, 1] as [number, number, number, number];
const SETTLE = [0.42, 0, 0.58, 1] as [number, number, number, number];
export const thinking = {
	duration: 1.6,
	tracks: [
		{
			codeId: EDGE,
			prop: 'thickness',
			keyframes: [
				{ time: 0, value: 0.045 },
				{ time: 0.35, value: 0.075, cubicBezier: SURGE },
				{ time: 0.75, value: 0.05, cubicBezier: SETTLE },
				{ time: 1.1, value: 0.068, cubicBezier: SURGE },
				{ time: 1.6, value: 0.045, cubicBezier: SETTLE },
			],
		},
		{
			codeId: EDGE,
			prop: 'softness',
			keyframes: [
				{ time: 0, value: 0.085 },
				{ time: 0.35, value: 0.1, cubicBezier: SURGE },
				{ time: 0.75, value: 0.088, cubicBezier: SETTLE },
				{ time: 1.1, value: 0.098, cubicBezier: SURGE },
				{ time: 1.6, value: 0.085, cubicBezier: SETTLE },
			],
		},
		{
			codeId: BLOOM,
			prop: 'intensity',
			keyframes: [
				{ time: 0, value: 10 },
				{ time: 0.35, value: 18, cubicBezier: SURGE },
				{ time: 0.75, value: 11, cubicBezier: SETTLE },
				{ time: 1.1, value: 16, cubicBezier: SURGE },
				{ time: 1.6, value: 10, cubicBezier: SETTLE },
			],
		},
	] satisfies Track<number>[],
};

// One quick surge of the edge and bloom out of rest and back, peaking at `peak` seconds. `size`
// (how far the bloom spreads) is optional; without it the bloom only brightens.
type Peak = { thickness: number; softness: number; intensity: number; size?: number };
function surge(duration: number, peak: number, top: Peak) {
	const rest: Required<Peak> = { thickness: 0.045, softness: 0.085, intensity: 10, size: 5 };
	const props = (['thickness', 'softness', 'intensity', 'size'] as const).filter((prop) => top[prop] !== undefined);
	return {
		duration,
		tracks: props.map((prop) => ({
			codeId: prop === 'intensity' || prop === 'size' ? BLOOM : EDGE,
			prop,
			keyframes: [
				{ time: 0, value: rest[prop] },
				{ time: peak, value: top[prop]!, cubicBezier: SURGE },
				{ time: duration, value: rest[prop], cubicBezier: SETTLE },
			],
		})) satisfies Track<number>[],
	};
}

// Clicking the orb: a quick flash that is mostly bloom, spreading wider and brighter, while the
// edge itself barely thickens.
export const flash = surge(0.4, 0.1, { thickness: 0.052, softness: 0.09, intensity: 26, size: 14 });

// Game over: the orb goes nearly dark, the edge thinning and the bloom all but out, then slowly
// relights.
export const dim = surge(3.2, 0.7, { thickness: 0.03, softness: 0.07, intensity: 2.5 });

// Now and then on its own: a smaller, softer flicker, so the orb feels alive.
export const flicker = surge(0.9, 0.3, { thickness: 0.055, softness: 0.092, intensity: 13 });

// Pointing at the orb lifts its glow a little (`hover`, as a touch of typing would); holding it down
// charges it to full glow over `charge` s. Let go with more than `min` charged and it bursts: a
// flash bigger and wider the longer it was held, and a spin of up to `spin` degrees.
export const press = { hover: 0.15, charge: 1.2, min: 0.25, spin: 360 };
export const burst = (charge: number) =>
	surge(0.4 + 0.4 * charge, 0.1 + 0.05 * charge, {
		thickness: 0.052 + 0.01 * charge,
		softness: 0.09 + 0.01 * charge,
		intensity: 26 + 16 * charge,
		size: 14 + 10 * charge,
	});

// Answering: each row of the answer kicks the glow by `kick` as it rises in, so the orb seems to
// speak it, a blip per line or a short glow over a long list.
export const speech = { kick: 0.25 };

// A question it has no answer to: a red glow, hidden behind the moon, whirls out past the rim and
// back in (`turns` times round in `duration` s, reaching `reach`), lighting the corona red as it
// goes, while the bloom flares and the edge itself flushes a brighter red.
const MISS = surge(0.4, 0.15, { thickness: 0.055, softness: 0.09, intensity: 24, size: 9 });
export const miss = {
	duration: MISS.duration,
	tracks: [
		...MISS.tracks,
		{
			codeId: EDGE,
			prop: 'color',
			colors: ['#ffffff', '#ff4d4d'],
			keyframes: [
				{ time: 0, value: 0 },
				{ time: 0.08, value: 1, cubicBezier: SURGE },
				{ time: 0.25, value: 1 },
				{ time: 0.4, value: 0, cubicBezier: SETTLE },
			],
		},
	] satisfies Track<number>[],
	codeId: AURA_RED,
	turns: 1,
	reach: 0.55,
};

// Coming back to the page after a while: two soft blips of the bloom, like a double blink.
export const greet = {
	duration: 1,
	tracks: [
		{
			codeId: BLOOM,
			prop: 'intensity',
			keyframes: [
				{ time: 0, value: 10 },
				{ time: 0.15, value: 14, cubicBezier: SURGE },
				{ time: 0.35, value: 10.5, cubicBezier: SETTLE },
				{ time: 0.5, value: 15, cubicBezier: SURGE },
				{ time: 1, value: 10, cubicBezier: SETTLE },
			],
		},
	] satisfies Track<number>[],
};

// Moods. Every sign of life (the pointer moving a little, a key more, a click or a question the
// most) raises a slow `activity` (0–1) that fades by half every `halfLife` s, and the pulse
// breathes faster with it, up to `fast` times its pace. After `dozeAfter` s with nothing at all the
// orb dozes: it breathes at `slow` and its edge thins to `thin` times its thickness, until the next
// sign of life startles it awake. Back on the page after `away` s, it greets.
export const mood = {
	halfLife: 6,
	fast: 1.6,
	slow: 0.65,
	thin: 0.85,
	dozeAfter: 30,
	away: 20,
	kicks: { pointer: 0.005, key: 0.12, click: 0.3, ask: 0.5 },
};

// Typing wakes the orb: each keystroke adds `kick` energy (up to 1), which fades by half every
// `halfLife` seconds. The bloom jumps after it within `attack` seconds, from rest (intensity 10,
// size 5) towards `peak` at full energy, so every key shows as its own blip and steady typing
// glows a little past the click flash.
export const typing = {
	codeId: BLOOM,
	kick: 0.4,
	halfLife: 0.35,
	attack: 0.04,
	rest: { intensity: 10, size: 5 },
	peak: { intensity: 30, size: 16 },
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

// The two coloured glows: each circles the orb at its own uneven pace, in opposite directions,
// while its distance from the centre breathes between `near` (hidden behind the moon) and `far`
// (just past the rim, at 0.3; a glow starts to show from about 0.16). Every motion is a sum of slow
// sines with periods (s) that share no rhythm with each other or the pulse and drift, so a glow only
// peeks out now and then and the pattern never visibly repeats.
export const auras = [
	{ codeId: AURA_BLUE, turn: 1, turnPeriods: [33, 10], near: 0.05, far: 0.36, reachPeriods: [13, 23] },
	{ codeId: AURA_PINK, turn: -1, turnPeriods: [43, 17], near: 0.05, far: 0.36, reachPeriods: [19, 31] },
];

// Clicking the orb also flicks the drift: the eclipse turns this much further, fast then easing
// off, on top of its slow wander. The extra turn stays, so the drift simply carries on from there.
export const spin = {
	degrees: 90,
	duration: 0.15,
	ease: [0.15, 0.85, 0.35, 1] as [number, number, number, number],
};
