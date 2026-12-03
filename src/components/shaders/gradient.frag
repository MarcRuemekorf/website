// Flowing colour field; brightens around the pointer.
void main() {
	vec2 uv = gl_FragCoord.xy / u_resolution;
	vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution) / u_resolution.y;

	float t = u_time * 0.4;
	for (int i = 1; i < 6; i++) {
		float fi = float(i);
		p += vec2(sin(p.y * fi + t) / fi, cos(p.x * fi + t) / fi) * 0.4;
	}
	vec3 col = 0.5 + 0.5 * cos(vec3(0.0, 2.0, 4.0) + p.xyx * 2.0 + t);

	float glow = 0.15 / (length(gl_FragCoord.xy - u_mouse) / u_resolution.y + 0.15);
	col += glow * 0.3 * step(1.0, length(u_mouse));

	fragColor = vec4(col * (0.85 + 0.15 * uv.y), 1.0);
}
