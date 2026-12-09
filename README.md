# marcruemekorf website

My personal site. The homepage is an orb you can ask questions: it answers about my work, shows the weather in Amersfoort next to live webcams that look the same, and turns into a game of Asteroids if you ask for one.

## Stack

- [Astro](https://astro.build) 7, built as a static site, with TypeScript in strict mode
- Content collections with MDX for blog posts (`src/content/posts`)
- WebGL2 fragment shaders written by hand, plus the [`shaders`](https://shaders.com) library for the orb and background
- [Motion](https://motion.dev) for animation
- [Biome](https://biomejs.dev) for linting and formatting
- Hosted on Vercel

## Getting started

Requires Node 22 or later.

```sh
npm install
cp .env.example .env   # optional: a Windy API key for webcams in the weather answer
npm run dev
```

## Commands

| Command              | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `npm run dev`        | Start the dev server at `localhost:4321`            |
| `npm run dev:webgpu` | Open the dev server in Chromium with WebGPU enabled |
| `npm run build`      | Build the site into `dist/`                         |
| `npm run preview`    | Serve the build locally                             |
| `npm run check`      | Type-check with `astro check`                       |
| `npm run lint`       | Check linting and formatting with Biome             |
| `npm run format`     | Apply Biome's formatting and safe fixes             |

## Structure

```text
src/
├── components/
│   ├── AskOrb.astro    the homepage: the orb, the questions and the answers
│   ├── games/          Asteroids around the orb
│   ├── shaders/        the orb, the background and the ShaderCanvas element
│   ├── tube/           stills played on an old TV tube
│   └── weather/        weather from Open-Meteo, webcams from Windy
├── content/posts/      blog posts (MDX)
├── layouts/
│   ├── Site.astro      the document every page shares
│   └── Page.astro      text pages: nav and a readable column
└── pages/              home, an own page per answer (/about, /work, …) and the blog
```
