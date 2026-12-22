// Thin entry point: if anything fails while loading, reply with JSON instead of
// crashing the function (FUNCTION_INVOCATION_FAILED).
let app;

export default async function handler(req, res) {
  try {
    app ??= await import('../lib/app.js');
    return await app.default(req, res);
  } catch (e) {
    console.error(e);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ error: `Server failed to start (${e.code || e.name}). Check the Vercel logs.` }));
  }
}
