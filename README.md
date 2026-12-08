# RepoAtlas

See how any codebase fits together. Paste a public GitHub link or drop a zip, and RepoAtlas draws an interactive map of every file and import, then points out:

- **Core files**: the files everything else depends on
- **Possibly unused files**: nothing imports them
- **Circular imports**: files that import each other in a loop
- **Broken imports** and the outside packages the project uses

Live: https://iblox-repoatlas.vercel.app

## How it works

No AI. RepoAtlas downloads the repo as one zip, reads every JavaScript, TypeScript, Vue, Svelte and Python file, and follows the import lines. It understands relative imports, `tsconfig` path aliases (like `@/lib/...`), monorepo workspace packages and Python packages (including relative `from . import x`). Loops are found with Tarjan's strongly-connected-components algorithm.

Zips you upload are read in your browser and never sent to the server; only the finished map is saved, so it can be shared with a link.

## Stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, React Flow + dagre for the map, fflate for zips, Supabase (Postgres) for saved maps, Vercel. Share images are generated with `next/og`.

Built by Abiola Oluyole · IBlox
