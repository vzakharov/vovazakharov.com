/**
 * The diagnostics laid over the running island, shown by key: the panel of what
 * reproduces a view and how fast it draws, with the share link and the
 * measuring of each look, and the frame rate for the corner. The scene it reads
 * is `scene`'s; the canvas under it, and the corner, are `screen`'s.
 */

export { installDiagnostics, type Panel } from './ui/diagnostics';
export { DiagnosticsPanel } from './ui/diagnostics-panel';
