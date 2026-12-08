import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RepoAtlas", short_name: "RepoAtlas", description: "See how any codebase fits together.",
    start_url: "/", display: "standalone", background_color: "#05070a", theme_color: "#05070a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }, { src: "/apple-icon", sizes: "180x180", type: "image/png" }],
  };
}
