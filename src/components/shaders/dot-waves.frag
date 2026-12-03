// Blue rounded squares on a cyan backdrop. A moving wave field shrinks the squares,
// so bright cyan grid lines open up along the waves and close again behind them.
// Tweak these to change the look:
const float CELL = 5.0;            // grid pitch, CSS px
const float SPEED = 0.55;          // wave speed
const float SCALE = 3.0;           // wave size (lower = broader bands)
const float TOP_GLOW = 0.15;       // extra light towards the top edge
// Cursor interaction (set either to 0.0 to turn it off, or mix both):
const float RADIUS = 170.0;        // size of the affected area, CSS px
const float LENS = 0.45;           // magnifying bulge (0.45 = up to 1.8x)
const float TWIST = 0.0;           // swirl around the cursor, radians at the centre (try 1.5)
const float LENS_LIGHT = 0.35;     // extra light under the cursor
const vec3 CYAN = vec3(0.0, 0.737, 1.0);   // #00bcff, shows through the gaps
const vec3 BLUE = vec3(0.0, 0.184, 1.0);   // #002fff, the squares

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

// 0..1 light intensity: soft, mostly upright streaks that sweep sideways and bend over time.
float field(vec2 p, float t) {
	vec2 warp = vec2(noise(p * 0.7 + t * 0.15), noise(p * 0.7 - t * 0.12 + 7.1)) - 0.5;
	p += warp * 1.6;
	float a = sin(p.x * 2.1 + p.y * 0.7 + t * 1.0);
	float b = sin(p.x * 3.4 - p.y * 1.1 - t * 0.8 + 1.7);
	float c = sin(p.x * 1.3 + p.y * 1.9 + t * 0.6 + 4.2);
	float v = 0.5 + 0.22 * a + 0.16 * b + 0.12 * c;
	return smoothstep(0.28, 0.85, v);
}

// Signed distance to a rounded square of half-size h and corner radius r.
float roundedSquare(vec2 p, float h, float r) {
	vec2 q = abs(p) - (h - r);
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Moves where a pixel looks up the grid, like a lens: sampling closer to the cursor magnifies,
// sampling at a rotated position swirls. `fall` (0..1) is how strongly this pixel is affected.
vec2 warp(vec2 p, vec2 mouse, out float fall) {
	vec2 off = p - mouse;
	fall = u_mouseStrength * exp(-dot(off, off) / (RADIUS * RADIUS));
	off *= 1.0 - LENS * fall;
	float a = TWIST * fall;
	off = mat2(cos(a), sin(a), -sin(a), cos(a)) * off;
	return mouse + off;
}

void main() {
	vec2 frag = gl_FragCoord.xy / u_pixelRatio;
	vec2 res = u_resolution / u_pixelRatio;
	float t = u_time * SPEED;

	float fall;
	vec2 g = warp(frag, u_mouse / u_pixelRatio, fall);

	// One intensity per cell (sampled at its centre), so each square is a single size.
	vec2 cell = floor(g / CELL);
	vec2 centre = (cell + 0.5) * CELL;
	float y = centre.y / res.y; // 0 at the bottom, 1 at the top
	float v = field(centre / res.y * SCALE * vec2(1.0, 0.6), t);
	v = clamp(v + TOP_GLOW * smoothstep(0.3, 1.0, y) + LENS_LIGHT * fall, 0.0, 1.0);

	// Dim: thin faint grid lines, brightest where rounded corners meet. Bright: squares shrink, cyan grid opens up.
	float h = CELL * mix(0.42, 0.28, v);
	float d = roundedSquare(g - centre, h, h * 0.5);
	// Half a device pixel in grid space (smaller where magnified): crisp but not jagged edges.
	float aa = 0.5 / u_pixelRatio * (1.0 - LENS * fall);
	float square = 1.0 - smoothstep(-aa, aa, d);

	fragColor = vec4(mix(CYAN, BLUE, square), 1.0);
}
