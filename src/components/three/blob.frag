varying vec3 v_normal;
varying float v_displacement;

void main() {
	vec3 n = normalize(v_normal);
	float light = 0.4 + 0.6 * max(dot(n, normalize(vec3(0.5, 0.8, 1.0))), 0.0);
	vec3 col = mix(vec3(0.25, 0.1, 0.7), vec3(1.0, 0.45, 0.6), v_displacement * 0.5 + 0.5);
	gl_FragColor = vec4(col * light, 1.0);
}
