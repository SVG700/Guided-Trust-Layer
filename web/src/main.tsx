import { createRoot } from "react-dom/client";
import "@fontsource/instrument-serif/400.css";
import "@fontsource-variable/inter";
import "@fontsource/noto-sans-kannada/400.css";
import "@fontsource/noto-sans-kannada/600.css";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/600.css";
import "./ui/base.css";
import "./ui/components.css";
import "./ui/shell.css";
import App from "./App";
import { isApp } from "./lib/api";

// Phones, tablets and the Android app get the app itself, edge to edge. Only a wide browser gets the presenter view
// (phone frame beside the demo scenarios), for pitching from a laptop.
const wide = matchMedia("(min-width: 1000px)");
const mode = () => document.documentElement.classList.toggle("device", (isApp() || !wide.matches) && !location.hash.startsWith("#/stage"));
mode();
// Curved-edge phones (OnePlus 8 Pro and similar) report no inset for the bend, so the Android app keeps a side gutter.
document.documentElement.classList.toggle("curved", isApp());
wide.addEventListener("change", mode);
addEventListener("hashchange", mode);

createRoot(document.getElementById("root")!).render(<App />);
