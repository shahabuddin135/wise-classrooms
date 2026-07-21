import type { MetadataRoute } from "next";

/** Web App Manifest — makes Wise Classrooms installable ("Add to Home Screen"). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wise Classrooms",
    short_name: "Wise Classrooms",
    description: "Simple, friendly classrooms — announcements, assignments, resources, and progress.",
    start_url: "/me",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8f9fa",
    theme_color: "#1a73e8",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
