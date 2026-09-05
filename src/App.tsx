import { PartsBuilder } from "./builder/PartsBuilder";
import "./ui/styles.css";

// Runner is temporarily unplugged while the builder moves to procedural
// SVG parts; it will be ported to render the parts fox next.
export default function App() {
  return <PartsBuilder />;
}
