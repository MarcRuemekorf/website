// Plays webcam stills as a feed on a dim tube behind the orb: a drifting fragment of each frame for
// a few seconds, then a cut through snow and a slipping vertical hold to the next. WebGL2, since
// the frames are textures; without it there is just no screen. With reduced motion it shows one
// still fragment and never cuts.
import FRAG from './screen.frag?raw';
import type { Shot } from './conditions';

const VERT = `#version 300 es
in vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

const HOLD = 5.5; // seconds a shot stays on
const CUT_IN = 0.12; // snow rising to the cut
const CUT_OUT = 0.45; // and clearing after it
const ZOOM = [1.25, 1.6]; // a fragment, not the whole view: how far each shot is cropped in

interface Loaded {
	texture: WebGLTexture;
	width: number;
	height: number;
}

// One shot as played: where its crop starts and where it drifts to.
interface Take {
	frame: Loaded;
	zoom: number;
	from: [number, number];
	to: [number, number];
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
	const shader = gl.createShader(type)!;
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader compile failed');
	return shader;
}

function load(src: string) {
	const image = new Image();
	image.crossOrigin = 'anonymous';
	image.src = src;
	return image.decode().then(() => image);
}

const ease = (t: number) => t * t * (3 - 2 * t);

export class WeatherScreen {
	private gl: WebGL2RenderingContext;
	private uniforms: Record<string, WebGLUniformLocation | null> = {};
	private frames: Loaded[] = [];
	private take?: Take;
	private next = 0;
	private shotAt = 0;
	private frameId = 0;
	private fadeTimer = 0;
	private run = 0; // bumped by every show and hide, so frames still loading for an old one are dropped
	private still: boolean;

	constructor(private canvas: HTMLCanvasElement, options: { still: boolean }) {
		this.still = options.still;
		const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
		if (!gl) throw new Error('No WebGL2');
		this.gl = gl;
		const program = gl.createProgram()!;
		gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
		gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
		gl.linkProgram(program);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Shader link failed');
		gl.useProgram(program);
		for (const name of ['u_frame', 'u_crop', 'u_resolution', 'u_pixelRatio', 'u_time', 'u_static', 'u_roll']) {
			this.uniforms[name] = gl.getUniformLocation(program, name);
		}
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
		const pos = gl.getAttribLocation(program, 'a_pos');
		gl.enableVertexAttribArray(pos);
		gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
		gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
	}

	// Plays as soon as one frame is in; the rest join as they arrive, and one that fails is left out.
	async show(shots: Shot[]) {
		this.hide(true);
		this.canvas.classList.add('on');
		const run = ++this.run;
		const loading = shots.map(async (shot) => {
			const image = await load(shot.src).catch((error) => {
				console.info(`[weather] Skipped a webcam frame (${shot.place}).`);
				throw error;
			});
			if (run === this.run) this.upload(image);
		});
		await Promise.any(loading).catch(() => {});
		if (run !== this.run || !this.frames.length) return;
		this.shotAt = performance.now() / 1000;
		this.take = this.cue();
		this.frameId = requestAnimationFrame(this.draw);
	}

	// Fades out, then stops drawing and lets the frames go (their links expire anyway).
	hide(now = false) {
		this.run++;
		this.canvas.classList.remove('on');
		clearTimeout(this.fadeTimer);
		const stop = () => {
			cancelAnimationFrame(this.frameId);
			this.frames.forEach((frame) => this.gl.deleteTexture(frame.texture));
			this.frames = [];
			this.take = undefined;
			this.next = 0;
		};
		if (now) stop();
		else this.fadeTimer = window.setTimeout(stop, 1500);
	}

	private upload(image: HTMLImageElement) {
		const gl = this.gl;
		const texture = gl.createTexture()!;
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		this.frames.push({ texture, width: image.naturalWidth, height: image.naturalHeight });
	}

	private cue(): Take {
		const frame = this.frames[this.next++ % this.frames.length];
		const zoom = this.still ? ZOOM[0] : ZOOM[0] + Math.random() * (ZOOM[1] - ZOOM[0]);
		const spot = (): [number, number] => [Math.random(), Math.random()];
		return { frame, zoom, from: spot(), to: this.still ? [0.5, 0.5] : spot() };
	}

	// The part of the frame on screen: cover-fitted (never stretched), zoomed in, and moved from one
	// spot to another over the shot. Spots are 0..1 across the room the crop has to move in.
	private crop(take: Take, progress: number) {
		const screen = this.canvas.width / this.canvas.height;
		const picture = take.frame.width / take.frame.height;
		const w = (screen > picture ? 1 : screen / picture) / take.zoom;
		const h = (screen > picture ? picture / screen : 1) / take.zoom;
		const at = (i: 0 | 1) => take.from[i] + (take.to[i] - take.from[i]) * ease(progress);
		return [at(0) * (1 - w), at(1) * (1 - h), w, h] as const;
	}

	private resize() {
		const ratio = Math.min(devicePixelRatio, 2);
		const width = Math.round(this.canvas.clientWidth * ratio);
		const height = Math.round(this.canvas.clientHeight * ratio);
		if (this.canvas.width !== width || this.canvas.height !== height) {
			this.canvas.width = width;
			this.canvas.height = height;
		}
		this.gl.viewport(0, 0, width, height);
		return ratio;
	}

	private draw = (ms: number) => {
		const gl = this.gl;
		const time = ms / 1000;
		let since = time - this.shotAt;

		// Past the hold the snow rises; at its peak the next shot is cut in, and it clears again.
		let snow = 0;
		let roll = 0;
		if (!this.still && this.frames.length > 1) {
			if (since > HOLD) {
				this.shotAt = time;
				this.take = this.cue();
				since = 0;
			}
			if (since > HOLD - CUT_IN) snow = ease((since - HOLD + CUT_IN) / CUT_IN);
			else if (since < CUT_OUT) {
				snow = 1 - ease(since / CUT_OUT);
				roll = 0.3 * (1 - ease(since / CUT_OUT)) ** 2;
			}
		}

		const take = this.take!;
		const ratio = this.resize();
		gl.bindTexture(gl.TEXTURE_2D, take.frame.texture);
		gl.uniform1i(this.uniforms.u_frame, 0);
		gl.uniform4f(this.uniforms.u_crop, ...this.crop(take, this.still ? 0 : Math.min(since / HOLD, 1)));
		gl.uniform2f(this.uniforms.u_resolution, this.canvas.width, this.canvas.height);
		gl.uniform1f(this.uniforms.u_pixelRatio, ratio);
		gl.uniform1f(this.uniforms.u_time, time);
		gl.uniform1f(this.uniforms.u_static, snow);
		gl.uniform1f(this.uniforms.u_roll, roll);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		if (!this.still) this.frameId = requestAnimationFrame(this.draw);
	};
}
