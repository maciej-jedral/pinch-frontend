import type { MetadataRoute } from "next";

/** Makes Pinch installable to a phone's home screen, opening on the cookbook. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pinch",
    short_name: "Pinch",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#fafaf9",
    icons: [
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
