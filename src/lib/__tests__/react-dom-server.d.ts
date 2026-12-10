// The repo carries no @types/react-dom; the dossier-view test needs only this.
declare module 'react-dom/server' {
  import type { ReactNode } from 'react'
  export function renderToStaticMarkup(element: ReactNode): string
}
