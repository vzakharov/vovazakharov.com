/**
 * The diagnostics laid over the running island, shown by key: what reproduces a
 * view and how fast it draws. The scene they read is `scene`'s; the canvas
 * under them, and the corner, are `screen`'s.
 */

export { installDiagnostics, type Panel } from './ui/diagnostics';
export { DiagnosticsPanel } from './ui/diagnostics-panel';
