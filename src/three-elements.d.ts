import type { ThreeElements } from "@react-three/fiber";

declare global {
  namespace React {
    namespace JSX {
      // React Three Fiber v9: register three.js elements (<mesh/>, <group/>, …)
      // eslint-disable-next-line @typescript-eslint/no-empty-object-type
      interface IntrinsicElements extends ThreeElements {}
    }
  }
}
