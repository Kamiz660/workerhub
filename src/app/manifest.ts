import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "WorkerHub - Find Local Workers",
    short_name: "WorkerHub",
    description:
      "Connect with verified electricians, plumbers, and skilled tradespeople in Koothattukulam and nearby areas.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f8fc",
    theme_color: "#0066c6",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
