#version 300 es
// A still on a tired tube: the frame, washed towards phosphor grey, behind scanlines and a
// phosphor mask on bulging glass. At a cut (u_static) the picture tears, snows over and slips its
// vertical hold (u_roll). Drawn dim by the page; the brightness here is the tube's own.
precision highp float;

// Tweak these to change the look:
const float CURVE = 0.025;         // glass bulge
const float LINE_PX = 3.0;         // scanline pitch, CSS px
const float TRIAD_PX = 3.0;        // width of one red-green-blue phosphor triad, CSS px
const float MASK_DIM = 0.6;        // brightness between phosphor stripes
const float COLOUR = 0.45;         // how much of the camera's colour survives
const float FRINGE = 0.0016;       // colour guns out of convergence
const float WAVE = 0.0008;         // how far the scanlines wobble sideways
const float SNOW = 0.03;           // the faint static that never quite goes away
const float CUT_SNOW = 0.55;       // how much of the picture the snow covers at a cut
const float VIGNETTE = 0.15;       // how much the edges dim
const vec3 PHOSPHOR = vec3(0.86, 0.95, 1.0);  // a cool white, like the page's glow

uniform sampler2D u_frame;
uniform vec4 u_crop;               // xy: corner of the fragment in the frame, zw: its size (0..1)
uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_time;
uniform float u_static;            // 0..1, peaks at a cut
uniform float u_roll;              // vertical hold slip, in screen heights
out vec4 fragColor;

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

vec3 frame(vec2 p) {
	return texture(u_frame, u_crop.xy + clamp(p, 0.0, 1.0) * u_crop.zw).rgb;
}

void main() {
	vec2 c = gl_FragCoord.xy / u_resolution * 2.0 - 1.0;
	// Bulging glass, scaled so its corners meet the window's: the picture bows but fills it, no edge.
	vec2 q = c * (1.0 + CURVE * dot(c, c)) / (1.0 + 2.0 * CURVE);
	vec2 p = q * 0.5 + 0.5;

	// Losing vertical hold: the picture slides and wraps, with the blanking bar between.
	p.y = fract(p.y + u_roll);
	float blank = u_roll != 0.0 ? smoothstep(0.0, 0.05, p.y) * smoothstep(1.0, 0.95, p.y) : 1.0;

	// Each scanline is drawn a little off; at a cut they tear sideways.
	float lines = u_resolution.y / (u_pixelRatio * LINE_PX);
	float row = floor(p.y * lines);
	float tick = floor(u_time * 24.0);
	p.x += WAVE * sin(row * 0.21 + u_time * 5.0);
	p.x += (hash(vec2(row, tick)) - 0.5) * 0.08 * u_static * u_static;
	p.x += step(0.985, hash(vec2(floor(row / 12.0), tick))) * 0.01 * u_static;

	vec3 light = vec3(frame(p + vec2(FRINGE, 0.0)).r, frame(p).g, frame(p - vec2(FRINGE, 0.0)).b);
	float lum = dot(light, vec3(0.299, 0.587, 0.114));
	light = mix(vec3(lum) * PHOSPHOR, light, COLOUR);

	// The beam: bright lines swell over the dark gaps between them.
	float dy = fract(p.y * lines) - 0.5;
	float w = mix(0.22, 0.45, lum);
	light *= exp(-dy * dy / (2.0 * w * w)) * 1.3;
	float stripe = mod(floor(gl_FragCoord.x / (u_pixelRatio * TRIAD_PX / 3.0)), 3.0);
	vec3 mask = vec3(MASK_DIM);
	mask[int(stripe)] = 1.0;
	light *= mix(mask, vec3(1.0), lum * 0.4);

	// Snow, coarse as the tube's own pixels; over everything at a cut.
	float snow = hash(floor(gl_FragCoord.xy / (u_pixelRatio * 2.0)) + fract(u_time * 7.31) * 113.0);
	light = mix(light + (snow - 0.5) * SNOW, vec3(snow * 0.6), u_static * CUT_SNOW);

	// A soft bar rolls down, the brightness wavers, the edges dim.
	float bar = fract(p.y - (1.0 - fract(u_time * 0.05)) + 0.5) - 0.5;
	light *= 1.0 + 0.12 * exp(-bar * bar / 0.004);
	light *= 1.0 + 0.03 * sin(u_time * 47.0) * sin(u_time * 3.7);
	light *= (1.0 - VIGNETTE * dot(c, c)) * blank;

	fragColor = vec4(max(light, 0.0), 1.0);
}
