// "Defend the orb": Asteroids, played around the homepage orb. Rocks drift in from the screen edges
// and fall towards the orb, which pulls on them (and on your shots) like a small sun. Your ship is
// tethered to the orb: it swings around it to wherever the pointer is and always faces outwards,
// so you aim by pointing at a rock. Click, hold or press Space to fire. Three rocks reaching the
// orb end the game. Drawn as white vector lines on its own 2D canvas,
// sparks in the orb's aura colours. The page decides what the orb does; it hears about it through
// the callbacks.

import { must } from '../must';

export interface Orb {
	x: number;
	y: number;
	radius: number;
}

export interface Callbacks {
	/** Where the orb is right now, in CSS px (it floats). */
	orb: () => Orb;
	onScore: (score: number) => void;
	onHit: (livesLeft: number) => void;
	onWave: (wave: number) => void;
	onEnd: (score: number) => void;
}

type Vec = { x: number; y: number };
type Rock = Vec & { vx: number; vy: number; r: number; size: 0 | 1 | 2; angle: number; spin: number; shape: number[] };
type Shot = Vec & { vx: number; vy: number; life: number };
type Spark = Vec & { vx: number; vy: number; life: number; max: number; color: string };

const LIVES = 3;
// Large, medium, small: radius (px) and points, as in the original.
const SIZES = [
	{ r: 42, points: 20 },
	{ r: 24, points: 50 },
	{ r: 13, points: 100 },
] as const;
// The orb's pull: acceleration (px/s²) at 150 px from its centre, falling off with distance (not
// distance squared, which left it too weak at the screen's edges to ever fetch a flung-out rock).
const PULL = 60 * 150;
const SHOT_PULL = PULL * 0.35;
// Rocks lose this share of their speed per second, so a fragment flung out fast slows down and the
// pull brings it back in.
const DRAG = 0.05;
const SHOT_SPEED = 720;
// Long enough for a shot to reach the screen's corners.
const SHOT_LIFE = 1.4;
const FIRE_EVERY = 0.16;
const STUN = 1.2;
// The tether: how far past the orb's rim the ship may sit (px), and how fast it swings (1/s).
const TETHER = { min: 30, max: 150, swing: 11 };
const SPARK_COLOURS = ['#ffffff', '#ffffff', '#3b9dff', '#ff5ac8'];

export class Asteroids {
	private ctx: CanvasRenderingContext2D;
	private w = 0;
	private h = 0;
	private pointer: Vec = { x: 0, y: 0 };
	// `angle` is both where the ship sits around the orb and where it points; `reach` its distance
	// from the orb's centre. vx, vy are only measured, for the shots to inherit.
	private ship = { x: 0, y: 0, vx: 0, vy: 0, angle: Math.PI / 2, reach: 0, stunned: 0, thrust: 0 };
	private rocks: Rock[] = [];
	private shots: Shot[] = [];
	private sparks: Spark[] = [];
	private firing = false;
	private cooldown = 0;
	private score = 0;
	private lives = LIVES;
	private wave = 0;
	private toSpawn = 0;
	private spawnIn = 0;
	private waveIn = 1.2;
	private over = false;
	private frame = 0;
	private last = 0;
	private abort = new AbortController();

	constructor(
		private canvas: HTMLCanvasElement,
		private cb: Callbacks,
	) {
		this.ctx = must(canvas.getContext('2d'), '2D canvas context');
	}

	start(at: Vec) {
		this.resize();
		this.pointer = { ...at };
		Object.assign(this.ship, { x: at.x, y: at.y });
		const signal = this.abort.signal;
		addEventListener('resize', () => this.resize(), { signal });
		addEventListener('pointermove', (e) => (this.pointer = { x: e.clientX, y: e.clientY }), { signal });
		addEventListener(
			'pointerdown',
			(e) => {
				if (e.button === 0) this.firing = true;
			},
			{ signal },
		);
		addEventListener('pointerup', () => (this.firing = false), { signal });
		addEventListener('blur', () => (this.firing = false), { signal });
		// Space fires too; it would otherwise scroll or press a focused button.
		addEventListener(
			'keydown',
			(e) => {
				if (e.code !== 'Space') return;
				e.preventDefault();
				this.firing = true;
			},
			{ signal },
		);
		addEventListener(
			'keyup',
			(e) => {
				if (e.code === 'Space') this.firing = false;
			},
			{ signal },
		);
		const orb = this.cb.orb();
		this.ship.angle = Math.atan2(at.y - orb.y, at.x - orb.x);
		this.ship.reach = orb.radius + TETHER.min;
		this.last = performance.now();
		this.frame = requestAnimationFrame(this.tick);
	}

	/** Ends the game now; the page gets onEnd as usual. */
	quit() {
		if (!this.over) this.end();
	}

	private end() {
		this.over = true;
		this.firing = false;
		// Let the last sparks fade, then clear and let go.
		setTimeout(() => {
			cancelAnimationFrame(this.frame);
			this.abort.abort();
			this.ctx.clearRect(0, 0, this.w, this.h);
		}, 900);
		this.cb.onEnd(this.score);
	}

	private resize() {
		const dpr = Math.min(devicePixelRatio || 1, 2);
		this.w = innerWidth;
		this.h = innerHeight;
		this.canvas.width = Math.round(this.w * dpr);
		this.canvas.height = Math.round(this.h * dpr);
		this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	}

	private tick = (now: number) => {
		// Clamped, so a hidden tab or a slow frame never teleports anything.
		const dt = Math.min((now - this.last) / 1000, 1 / 30);
		this.last = now;
		this.update(dt);
		this.draw();
		this.frame = requestAnimationFrame(this.tick);
	};

	private update(dt: number) {
		const orb = this.cb.orb();
		for (const s of this.sparks) s.life -= dt;
		this.sparks = this.sparks.filter((s) => s.life > 0);
		for (const s of this.sparks) {
			s.x += s.vx * dt;
			s.y += s.vy * dt;
			s.vx *= 1 - 2 * dt;
			s.vy *= 1 - 2 * dt;
		}
		if (this.over) return;

		this.updateShip(dt, orb);
		this.updateWaves(dt);

		// Shots: fly straight, bent a little by the orb, gone when old or off screen.
		this.cooldown -= dt;
		if (this.firing && this.cooldown <= 0 && this.ship.stunned <= 0) this.fire();
		this.shots = this.shots.filter((s) => {
			this.pull(s, orb, SHOT_PULL, dt);
			s.x += s.vx * dt;
			s.y += s.vy * dt;
			s.life -= dt;
			return s.life > 0 && s.x > -20 && s.x < this.w + 20 && s.y > -20 && s.y < this.h + 20;
		});

		for (const rock of [...this.rocks]) {
			this.pull(rock, orb, PULL, dt);
			rock.vx *= 1 - DRAG * dt;
			rock.vy *= 1 - DRAG * dt;
			rock.x += rock.vx * dt;
			rock.y += rock.vy * dt;
			rock.angle += rock.spin * dt;
			// As in the original, a rock drifting off one edge comes back on the opposite one. A fast
			// one can leave before the pull turns it, and an escaped rock would stall the wave.
			const m = rock.r;
			if (rock.x < -m) rock.x += this.w + 2 * m;
			else if (rock.x > this.w + m) rock.x -= this.w + 2 * m;
			if (rock.y < -m) rock.y += this.h + 2 * m;
			else if (rock.y > this.h + m) rock.y -= this.h + 2 * m;

			if (Math.hypot(rock.x - orb.x, rock.y - orb.y) < orb.radius + rock.r * 0.7) {
				this.remove(rock);
				this.burst(rock.x, rock.y, 28, 260);
				this.lives -= 1;
				this.cb.onHit(this.lives);
				if (this.lives <= 0) return this.end();
				continue;
			}
			const shot = this.shots.find((s) => Math.hypot(s.x - rock.x, s.y - rock.y) < rock.r);
			if (shot) {
				this.shots.splice(this.shots.indexOf(shot), 1);
				this.split(rock, shot);
				continue;
			}
			// Rocks shrug the ship off and leave it stunned for a moment; only the orb counts.
			if (this.ship.stunned <= 0 && Math.hypot(this.ship.x - rock.x, this.ship.y - rock.y) < rock.r + 8) {
				this.ship.stunned = STUN;
				this.burst(this.ship.x, this.ship.y, 10, 160);
			}
		}
	}

	// On the tether: the ship swings around the orb towards the pointer's angle, the shortest way and
	// quickly but not instantly, and slides out to the pointer's distance within the tether's reach.
	// It always faces straight out, so shots fly along the line from the orb through the pointer.
	private updateShip(dt: number, orb: Orb) {
		const s = this.ship;
		const ease = 1 - Math.exp(-dt * TETHER.swing);
		const want = Math.atan2(this.pointer.y - orb.y, this.pointer.x - orb.x);
		const turn = Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle)) * ease;
		s.angle += turn;
		const reach = Math.hypot(this.pointer.x - orb.x, this.pointer.y - orb.y);
		const clamped = Math.min(Math.max(reach, orb.radius + TETHER.min), orb.radius + TETHER.max);
		s.reach += (clamped - s.reach) * ease;
		const x = orb.x + Math.cos(s.angle) * s.reach;
		const y = orb.y + Math.sin(s.angle) * s.reach;
		s.vx = (x - s.x) / dt;
		s.vy = (y - s.y) / dt;
		s.x = x;
		s.y = y;
		s.stunned = Math.max(0, s.stunned - dt);
		// The flame flickers while it swings fast.
		s.thrust = Math.min(1, Math.abs(turn / dt) / 6);
	}

	// Each wave sends 2 + n large rocks, one after another, a little faster each time. The next wave
	// starts once the sky is clear.
	private updateWaves(dt: number) {
		if (this.toSpawn > 0) {
			this.spawnIn -= dt;
			if (this.spawnIn <= 0) {
				this.spawn();
				this.toSpawn -= 1;
				this.spawnIn = Math.max(0.6, 1.8 - this.wave * 0.12) * (0.7 + Math.random() * 0.6);
			}
		} else if (this.rocks.length === 0) {
			// The next wave comes a moment after the last rock is gone.
			this.waveIn -= dt;
			if (this.waveIn <= 0) {
				this.wave += 1;
				this.toSpawn = 2 + this.wave;
				this.spawnIn = 0.4;
				this.waveIn = 1.6;
				this.cb.onWave(this.wave);
			}
		}
	}

	private pull(body: Vec & { vx: number; vy: number }, orb: Orb, strength: number, dt: number) {
		const dx = orb.x - body.x;
		const dy = orb.y - body.y;
		const d = Math.max(Math.hypot(dx, dy), 70);
		const a = strength / d;
		body.vx += (dx / d) * a * dt;
		body.vy += (dy / d) * a * dt;
	}

	// From a random point just off screen, roughly towards the orb.
	private spawn() {
		const orb = this.cb.orb();
		const side = Math.floor(Math.random() * 4);
		const t = Math.random();
		const r = SIZES[0].r;
		const x = side === 0 ? -r : side === 1 ? this.w + r : t * this.w;
		const y = side === 2 ? -r : side === 3 ? this.h + r : t * this.h;
		const aim = Math.atan2(orb.y - y, orb.x - x) + (Math.random() - 0.5) * 0.9;
		const speed = (48 + Math.random() * 30) * (1 + this.wave * 0.1);
		this.rocks.push(this.rock(x, y, Math.cos(aim) * speed, Math.sin(aim) * speed, 0));
	}

	private rock(x: number, y: number, vx: number, vy: number, size: 0 | 1 | 2): Rock {
		const points = 9 + Math.floor(Math.random() * 3);
		const shape = Array.from({ length: points }, () => 0.72 + Math.random() * 0.38);
		return { x, y, vx, vy, size, r: SIZES[size].r, angle: Math.random() * 7, spin: (Math.random() - 0.5) * 1.6, shape };
	}

	private split(rock: Rock, shot: Shot) {
		this.remove(rock);
		this.score += SIZES[rock.size].points;
		this.cb.onScore(this.score);
		this.burst(rock.x, rock.y, 10 + (2 - rock.size) * 6, 200);
		if (rock.size === 2) return;
		// Two smaller rocks, flung apart across the shot's path.
		const across = Math.atan2(shot.vy, shot.vx) + Math.PI / 2;
		for (const side of [1, -1]) {
			const kick = 40 + Math.random() * 40;
			const next = (rock.size + 1) as 1 | 2;
			this.rocks.push(
				this.rock(
					rock.x,
					rock.y,
					rock.vx * 1.15 + Math.cos(across) * kick * side,
					rock.vy * 1.15 + Math.sin(across) * kick * side,
					next,
				),
			);
		}
	}

	private remove(rock: Rock) {
		this.rocks.splice(this.rocks.indexOf(rock), 1);
	}

	private fire() {
		this.cooldown = FIRE_EVERY;
		const { x, y, angle, vx, vy } = this.ship;
		this.shots.push({
			x: x + Math.cos(angle) * 12,
			y: y + Math.sin(angle) * 12,
			vx: Math.cos(angle) * SHOT_SPEED + vx * 0.3,
			vy: Math.sin(angle) * SHOT_SPEED + vy * 0.3,
			life: SHOT_LIFE,
		});
	}

	private burst(x: number, y: number, count: number, speed: number) {
		for (let i = 0; i < count; i++) {
			const a = Math.random() * Math.PI * 2;
			const v = speed * (0.3 + Math.random() * 0.7);
			const life = 0.4 + Math.random() * 0.5;
			const color = SPARK_COLOURS[Math.floor(Math.random() * SPARK_COLOURS.length)];
			this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color });
		}
	}

	private draw() {
		const { ctx } = this;
		ctx.clearRect(0, 0, this.w, this.h);
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		// A soft glow on every line, like an old vector screen.
		ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
		ctx.shadowBlur = 8;
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
		ctx.lineWidth = 1.5;

		for (const rock of this.rocks) {
			ctx.beginPath();
			rock.shape.forEach((k, i) => {
				const a = rock.angle + (i / rock.shape.length) * Math.PI * 2;
				const px = rock.x + Math.cos(a) * rock.r * k;
				const py = rock.y + Math.sin(a) * rock.r * k;
				i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
			});
			ctx.closePath();
			ctx.stroke();
		}

		ctx.fillStyle = '#ffffff';
		for (const s of this.shots) {
			ctx.beginPath();
			ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
			ctx.fill();
		}

		if (!this.over) this.drawShip();

		for (const s of this.sparks) {
			ctx.globalAlpha = s.life / s.max;
			ctx.shadowColor = s.color;
			ctx.fillStyle = s.color;
			ctx.fillRect(s.x - 1, s.y - 1, 2, 2);
		}
		ctx.globalAlpha = 1;
	}

	// The tether, faint and dotted from the orb's rim to the ship's tail; then the classic arrowhead
	// with a notched tail, and a flicker of flame while it swings fast.
	private drawShip() {
		const { ctx, ship } = this;
		const orb = this.cb.orb();
		const cos = Math.cos(ship.angle);
		const sin = Math.sin(ship.angle);
		ctx.save();
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
		ctx.shadowBlur = 0;
		ctx.lineWidth = 1;
		ctx.setLineDash([1.5, 6]);
		ctx.beginPath();
		ctx.moveTo(orb.x + cos * (orb.radius + 6), orb.y + sin * (orb.radius + 6));
		ctx.lineTo(ship.x - cos * 7, ship.y - sin * 7);
		ctx.stroke();
		ctx.restore();
		// Blinks while stunned.
		if (ship.stunned > 0 && Math.floor(ship.stunned * 10) % 2) return;
		ctx.save();
		ctx.translate(ship.x, ship.y);
		ctx.rotate(ship.angle);
		ctx.beginPath();
		ctx.moveTo(13, 0);
		ctx.lineTo(-9, -8);
		ctx.lineTo(-5, 0);
		ctx.lineTo(-9, 8);
		ctx.closePath();
		ctx.stroke();
		if (ship.thrust > 0.15 && Math.random() < 0.8) {
			ctx.beginPath();
			ctx.moveTo(-6, -3.5);
			ctx.lineTo(-6 - 10 * ship.thrust * (0.6 + Math.random() * 0.4), 0);
			ctx.lineTo(-6, 3.5);
			ctx.stroke();
		}
		ctx.restore();
	}
}
