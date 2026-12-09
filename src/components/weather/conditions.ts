// The weather in Amersfoort right now, and live webcams elsewhere in the world where it is the same.
// Weather from Open-Meteo (no key), webcams from Windy (PUBLIC_WINDY_KEY in .env; it ships in the
// page, so it should be a free-tier key). Windy's image links expire after ten minutes, so nothing
// is kept longer than five.

const HOME = { place: 'Amersfoort', latitude: 52.156, longitude: 5.388 };
const WINDY_KEY = import.meta.env.PUBLIC_WINDY_KEY as string | undefined;
const METEO = 'https://api.open-meteo.com/v1/forecast';
const WINDY = 'https://api.windy.com/webcams/api/v3/webcams';
const PAGES = 3; // of 50 webcams each, from random spots in Windy's free first thousand
const SHOTS = 6;
const KEEP_MS = 5 * 60 * 1000;

// What a webcam would show: WMO codes grouped by how they look, not by how they are measured.
export type Sky = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export interface Shot {
	src: string;
	place: string;
	link: string; // the webcam's page on Windy; Windy's terms ask for every image to link there
}

export interface Weather {
	place: string;
	temperature: number;
	sky: Sky;
	label: string; // Dutch, for "4° en bewolkt"
	shots: Shot[];
}

function sky(code: number): Sky {
	if (code <= 1) return 'clear';
	if (code <= 3) return 'cloudy';
	if (code <= 48) return 'fog';
	if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
	if (code >= 95) return 'storm';
	return 'rain';
}

function label(code: number) {
	if (code === 0) return 'helder';
	if (code === 1) return 'vrijwel helder';
	if (code === 2) return 'half bewolkt';
	if (code === 3) return 'bewolkt';
	if (code <= 48) return 'mistig';
	if (code <= 55) return 'motregen';
	if (code <= 57 || code === 66 || code === 67) return 'ijzel';
	if (code <= 65) return 'regen';
	if (code <= 77) return 'sneeuw';
	if (code <= 82) return 'buien';
	if (code <= 86) return 'sneeuwbuien';
	return 'onweer';
}

interface Now {
	temperature_2m: number;
	weather_code: number;
	is_day: number;
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
	const response = await fetch(url, init);
	if (!response.ok) throw new Error(`${response.status} from ${new URL(url).host}`);
	return response.json();
}

// Open-Meteo takes many places in one request and then answers with a list instead of one object.
async function now(places: { latitude: number; longitude: number }[]): Promise<Now[]> {
	const params = new URLSearchParams({
		latitude: places.map((p) => p.latitude.toFixed(3)).join(','),
		longitude: places.map((p) => p.longitude.toFixed(3)).join(','),
		current: 'temperature_2m,weather_code,is_day',
	});
	const answer = await json<{ current: Now } | { current: Now }[]>(`${METEO}?${params}`);
	return (Array.isArray(answer) ? answer : [answer]).map((a) => a.current);
}

interface Webcam {
	title: string;
	status: string;
	location?: { city?: string; country?: string; latitude: number; longitude: number };
	images?: { current?: { preview?: string } };
	urls?: { detail?: string };
}

async function webcams(key: string): Promise<Webcam[]> {
	const pages = Array.from({ length: PAGES }, () => {
		const params = new URLSearchParams({
			limit: '50',
			offset: String(Math.floor(Math.random() * 19) * 50),
			include: 'location,images,urls',
		});
		return json<{ webcams: Webcam[] }>(`${WINDY}?${params}`, { headers: { 'x-windy-api-key': key } });
	});
	const settled = await Promise.allSettled(pages);
	return settled.flatMap((page) => (page.status === 'fulfilled' ? page.value.webcams : []));
}

// Webcams where it looks like it does here: the same sky, and day where it is day (a night camera
// shows little but black). Without a key, or when nothing matches, there are simply no shots.
async function lookAlikes(home: Now): Promise<Shot[]> {
	if (!WINDY_KEY) return [];
	// Only live webcams that say where they are and have a picture to show.
	const cams = (await webcams(WINDY_KEY)).flatMap((cam) => {
		const src = cam.images?.current?.preview;
		if (cam.status !== 'active' || !cam.location || !src) return [];
		const shot = {
			src,
			place: cam.location.city || cam.title,
			link: cam.urls?.detail ?? 'https://www.windy.com/webcams',
		};
		return [{ location: cam.location, shot }];
	});
	if (!cams.length) return [];
	const weather = await now(cams.map((cam) => cam.location));
	const want = sky(home.weather_code);
	const matches = cams.filter(
		(_, i) => weather[i] && sky(weather[i].weather_code) === want && weather[i].is_day === home.is_day,
	);
	return matches
		.sort(() => Math.random() - 0.5)
		.slice(0, SHOTS)
		.map((cam) => cam.shot);
}

async function lookOutside(): Promise<Weather> {
	const [home] = await now([HOME]);
	const shots = await lookAlikes(home).catch((error) => {
		console.info(`[weather] No webcams (${error.message}).`);
		return [];
	});
	return {
		place: HOME.place,
		temperature: Math.round(home.temperature_2m),
		sky: sky(home.weather_code),
		label: label(home.weather_code),
		shots,
	};
}

let last: { at: number; weather: Promise<Weather> } | undefined;

export function weather() {
	if (!last || Date.now() - last.at > KEEP_MS) {
		last = { at: Date.now(), weather: lookOutside() };
		// A failed look is not kept: the next question tries again.
		last.weather.catch(() => (last = undefined));
	}
	return last.weather;
}
