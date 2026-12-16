import type { MetadataRoute } from "next";

// lets a phone show "Add to home screen" with the right name and colours
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Let’s Build Today",
    short_name: "Let’s Build",
    description:
      "A youth-led initiative bringing people together to identify real-world challenges, develop practical solutions and take action.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf6f1",
    theme_color: "#faf6f1",
  };
}
