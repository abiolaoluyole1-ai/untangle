/** A source file pulled out of a repo (text only). */
export interface SourceFile { path: string; text: string }

export type Lang = "ts" | "tsx" | "js" | "jsx" | "vue" | "svelte" | "py";

/** One file on the map. Kept short because maps are stored as JSON. */
export interface MapFile { p: string; l: Lang; n: number }

export interface Graph {
  v: 1;
  files: MapFile[];
  /** [from, to] indexes into files: "from imports to" */
  edges: [number, number][];
  /** imports that point at a file that doesn't exist: [from, what it asked for] */
  broken: [number, string][];
  /** outside packages and how many files use them */
  packages: [string, number][];
  /** lines of code per language, including languages we don't map yet */
  languages: Record<string, number>;
  truncated: boolean;
  /** where the code lives, for "open the file" links (not set for uploads) */
  src?: { web: string; blob: string; label: string; via: string | null };
}

export interface Stats {
  files: number;
  lines: number;
  edges: number;
  packages: number;
  broken: number;
  cycles: number;
  unused: number;
  top: string | null;
  languages: [string, number][];
}
