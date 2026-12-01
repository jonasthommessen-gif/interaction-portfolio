# React + TypeScript + Vite

## Architecture

- **Entry**: `index.html` loads `src/main.tsx`, which mounts `App` (with ErrorBoundary and React Router) on `#root`.
- **Routes**: SPA with lazy-loaded pages (Home, Projects, Project detail, About, 404). Layout (`AppLayout`) provides Navbar, loading gate, and TLE-based readiness.
- **Data**: CMS via Vercel `/api` → Neon Postgres + object storage (`src/lib/cms.ts`). Static fallback in `src/content/projects`. Satellite TLE data from CelesTrak API via `useTLEData` (cached, 6h refresh; static fallback when fetch fails). See [docs/NEON_SETUP.md](docs/NEON_SETUP.md).
- **Tests**: `npm run test` (watch), `npm run test:run`, `npm run test:coverage`. Unit tests for `satelliteMath`, `projects`, `curatedSats`, and `satelliteOverlayUtils`.

## Asset conventions (recommended)

### Rive
- Put `.riv` files in `public/rive/`
- Reference them via absolute paths, e.g. `/rive/White.logo.mascot.riv`

### Project media
- Cover videos/images (used on the Projects grid):
  - `public/media/projects/<slug>/cover.mp4`
  - `public/images/projects/<slug>/cover.jpg`
  - optional poster for videos: `public/images/projects/<slug>/poster.jpg`
- Case study showreel (project detail page):
  - `public/media/projects/<slug>/showreel.mp4`

For very large videos, consider hosting them (Vercel Blob / S3 / Cloudinary) and
referencing URLs so deploys stay fast.

## Security

- Run `npm audit` periodically and apply `npm audit fix` where safe. For breaking changes, plan upgrades before updating.

## Vercel (SPA routing)

This project uses React Router. To avoid 404s when visiting deep links like
`/projects/some-project` directly, we include `vercel.json` with a rewrite to
`/index.html`.

- Build Command: `npm run build`
- Output Directory: `dist`

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
