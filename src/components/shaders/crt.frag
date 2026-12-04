// An old tube screen: colour bands climb behind scanlines and a phosphor mask, on bulging glass.
// The pointer is a magnet (bends the beam, and magnetises the mask where it lingers);
// a press degausses. Dark surface: phosphors emit light. Light surface: they print as inks.
// Tweak these to change the look:
const float CURVE = 0.06;          // glass bulge
const float CORNER = 0.12;         // corner rounding of the glass
const float LINE_PX = 3.0;         // scanline pitch, CSS px
const float TRIAD_PX = 3.0;        // width of one red-green-blue phosphor triad, CSS px
const float MASK_DIM = 0.4;        // brightness between phosphor stripes
const float BAND_SPEED = 0.03;     // how fast the colour bands climb
const float GLOW = 0.18;           // halation: light bleeding through the glass
const float MAGNET = 0.08;         // how hard the pointer bends the beam
const float MAGNET_RADIUS = 0.3;   // reach of the pointer, in screen heights
const float INK = 1.7;             // ink density on a light surface
const vec3 DARK_SURFACE = vec3(0.047, 0.039, 0.035);  // #0c0a09, the page in dark mode
const vec3 PAPER = vec3(0.98, 0.98, 0.976);           // #fafaf9, the page in light mode
const vec3 TUBE = vec3(0.07, 0.075, 0.07);            // unlit phosphor, grey-green
const float TAU = 6.2831853;

uniform vec4 u_magnets[12];        // xy: device px (origin bottom-left), z: magnetisation 0..1
uniform float u_degaussAt;         // u_time of the last press, negative if none

float hash(float n) {
	return fract(sin(n) * 43758.5453);
}

vec3 rainbow(float a) {
	return vec3(cos(a), cos(a + TAU / 3.0), cos(a + 2.0 * TAU / 3.0));
}

// The signal: soft horizontal colour bands with dark gaps, drifting upward. p is 0..1.
vec3 picture(vec2 p, float t) {
	float wobble = 0.03 * sin(p.x * 3.0 + t * 0.4) + 0.015 * sin(p.x * 7.0 - t * 0.6);
	float phase = (p.y - t * BAND_SPEED + wobble) * 2.4;
	vec3 hue = 0.5 + 0.5 * cos(TAU * (phase * 0.37 + vec3(0.0, 0.33, 0.67)));
	float band = smoothstep(0.2, 0.9, 0.5 + 0.5 * sin(TAU * phase));
	return hue * band;
}

// One channel of the scanned image: sample the signal once per scanline, then draw that line as a
// beam with a soft vertical profile. Bright beams are wider, so highlights spill over the dark gaps.
float scan(vec2 p, float t, float lines, int ch) {
	float row = p.y * lines;
	vec3 s = picture(vec2(p.x, (floor(row) + 0.5) / lines), t);
	float lum = dot(s, vec3(0.299, 0.587, 0.114));
	float dy = fract(row) - 0.5;
	float w = mix(0.2, 0.5, lum);
	return s[ch] * exp(-dy * dy / (2.0 * w * w)) * 1.35;
}

float roundedBox(vec2 p, vec2 b, float r) {
	vec2 q = abs(p) - b + r;
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
	float aspect = u_resolution.x / u_resolution.y;
	float t = u_time;
	vec2 c = gl_FragCoord.xy / u_resolution * 2.0 - 1.0;   // position on the glass, -1..1
	vec2 ca = c * vec2(aspect, 1.0);                       // same, in screen heights (for distances)

	// Degauss: a decaying shake and colour swirl after a press.
	float since = u_time - u_degaussAt;
	float dg = u_degaussAt >= 0.0 ? exp(-since * 2.5) * step(0.0, since) * step(since, 3.0) : 0.0;
	float magnetFade = u_degaussAt >= 0.0 && since < 1.5 ? 1.0 - smoothstep(0.0, 1.2, since) : 1.0;

	// Bulging glass: sample further out towards the edges, so the picture bows.
	vec2 p = c * (1.0 + CURVE * dot(c, c));
	p *= 1.0 + 0.025 * dg * sin(since * 30.0);
	p += vec2(sin(since * 55.0 + c.y * 8.0), cos(since * 43.0 + c.x * 6.0)) * 0.02 * dg;

	// The pointer magnet bends the beam around it. Each colour gun is bent by a different
	// amount (convergence error), which fringes the picture near the pointer.
	vec2 mouse = u_mouse / u_resolution * 2.0 - 1.0;
	vec2 off = ca - mouse * vec2(aspect, 1.0);
	float pull = u_mouseStrength * exp(-dot(off, off) / (MAGNET_RADIUS * MAGNET_RADIUS));
	vec2 bend = (vec2(-off.y, off.x) + off * 0.4) * pull * MAGNET / MAGNET_RADIUS * vec2(1.0 / aspect, 1.0);
	vec2 pr = p + bend * 0.6;
	vec2 pg = p + bend;
	vec2 pb = p + bend * 1.4;

	// Purity errors: the magnetised mask tints the picture in rainbow blotches around each spot.
	vec3 tint = rainbow(atan(off.y, off.x) * 2.0) * pull * 0.8;
	for (int i = 0; i < 12; i++) {
		vec4 m = u_magnets[i];
		if (m.z <= 0.0) continue;
		vec2 o = ca - (m.xy / u_resolution * 2.0 - 1.0) * vec2(aspect, 1.0);
		float w = m.z * magnetFade * exp(-dot(o, o) / 0.06);
		tint += rainbow(atan(o.y, o.x) * 2.0 + length(o) * 9.0) * w * 0.7;
	}
	tint += rainbow(atan(c.y, c.x) + length(c) * 6.0 - since * 18.0) * dg * 1.2;

	// Scan the picture: three guns, scanlines, then the phosphor stripes on the glass.
	float lines = u_resolution.y / (u_pixelRatio * LINE_PX);
	vec3 beam = vec3(
		scan(pr * 0.5 + 0.5, t, lines, 0),
		scan(pg * 0.5 + 0.5, t, lines, 1),
		scan(pb * 0.5 + 0.5, t, lines, 2)
	);
	float stripe = mod(floor(gl_FragCoord.x / (u_pixelRatio * TRIAD_PX / 3.0)), 3.0);
	vec3 mask = vec3(MASK_DIM);
	mask[int(stripe)] = 1.0;
	float lum = dot(beam, vec3(0.299, 0.587, 0.114));
	mask = mix(mask, vec3(1.0), lum * 0.35);
	vec3 light = beam * mask + picture(pg * 0.5 + 0.5, t) * GLOW;
	light *= max(1.0 + tint, 0.0);

	// A soft bar rolls down the screen, brightness wavers by a few percent, edges dim.
	float y = pg.y * 0.5 + 0.5;
	float bar = fract(y - (1.0 - fract(t * 0.06)) + 0.5) - 0.5;
	light *= 1.0 + 0.1 * exp(-bar * bar / 0.004);
	light *= 1.0 + 0.02 * sin(t * 47.0) * sin(t * 3.7) + 0.02 * (hash(floor(t * 20.0)) - 0.5);
	light *= 1.0 - 0.25 * dot(c, c);

	// The glass edge: everything beyond it falls away to the surface.
	float edge = roundedBox(pg, vec2(1.0), CORNER);
	float glass = 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge);

	// Dark surface: phosphors add light to the tube. Light surface: each phosphor prints as an
	// ink of its colour, absorbing the other two (red ink absorbs green and blue).
	vec3 emitted = TUBE + light;
	vec3 absorbed = vec3(light.g + light.b, light.r + light.b, light.r + light.g) * 0.5;
	vec3 inked = PAPER * 0.97 * exp(-absorbed * INK);
	vec3 screen = mix(inked, emitted, u_dark);
	vec3 surface = mix(PAPER, DARK_SURFACE, u_dark);

	fragColor = vec4(mix(surface, screen, glass), 1.0);
}
