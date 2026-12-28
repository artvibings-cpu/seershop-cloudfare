// seershop on Cloudflare Workers.
// - Website pages, pictures and styles come from /public (free and unlimited on Cloudflare).
// - /api/* runs the shop's server code: checkout, the Vault, accounts and the Discord bot.
// - A cron trigger runs every minute: sticky messages, plus giveaways, reminders and alerts every 5 minutes.
import api, { ensureDbSchema, requestStore, scheduledTick } from "./api.mjs";

function useEnv(env) {
  globalThis.__SEER_ENV = env;
  // The server code reads settings with Netlify.env.get(name); on Cloudflare they come from the Worker's variables and secrets.
  globalThis.Netlify = { env: { get: (k) => { const v = env[k]; return v === undefined || v === null ? undefined : typeof v === "string" ? v : String(v); } } };
}

const DB_MISSING = "The database isn't connected yet. In Cloudflare, add the D1 database to this Worker with the binding name DB (see the setup steps), then deploy again.";

export default {
  async fetch(request, env, ctx) {
    useEnv(env);
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (url.pathname !== "/api/ping") {
      if (!env.DB) return Response.json({ error: DB_MISSING }, { status: 503 });
      try { await ensureDbSchema(); } catch (e) {
        console.error("database setup", e);
        return Response.json({ error: "The database couldn't be prepared. Try again in a minute." }, { status: 503 });
      }
    }
    const context = {
      ip: request.headers.get("CF-Connecting-IP") || "",
      geo: { country: request.cf && request.cf.country },
      waitUntil: (p) => ctx.waitUntil(Promise.resolve(p).catch((e) => console.error("background job", e)))
    };
    return requestStore.run({}, () => api(request, context));
  },

  async scheduled(event, env, ctx) {
    useEnv(env);
    if (!env.DB) return;
    ctx.waitUntil(requestStore.run({}, () => scheduledTick(new Date(event.scheduledTime).getUTCMinutes())).catch((e) => console.error("scheduled", e)));
  }
};
