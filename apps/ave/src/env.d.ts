/// <reference types="vite/client" />

declare module "*.md?raw" {
  const content: string;
  export default content;
}

declare module "*.mdx?raw" {
  const content: string;
  export default content;
}

declare module "*.pmdx?raw" {
  const content: string;
  export default content;
}

declare module "@scrolls/*" {
  const content: string;
  export default content;
}
