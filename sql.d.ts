// A `.sql` file is bundled as its text: `backends/cube/wrangler.jsonc` says so
// for the Worker, whose Durable Objects import the migrations drizzle-kit writes.
declare module '*.sql' {
  const text: string;
  export default text;
}
