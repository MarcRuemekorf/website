// Pushes each vertex along its normal by a time-varying wave pattern.
uniform float u_time;
varying vec3 v_normal;
varying float v_displacement;

void main() {
	float d = sin(position.x * 3.0 + u_time) * sin(position.y * 3.0 + u_time * 1.3) * sin(position.z * 3.0 + u_time * 0.7);
	v_displacement = d;
	v_normal = normalMatrix * normal;
	vec3 displaced = position + normal * d * 0.25;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
}
