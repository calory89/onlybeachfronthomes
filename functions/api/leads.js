/* Reads back what the forms collected.
   Locked behind ADMIN_TOKEN, which Carlos sets himself in the Cloudflare Pages
   project settings (Settings, Variables and secrets, ADMIN_TOKEN). Until it is
   set this endpoint answers 503 and shows nothing: no token, no default, no
   credential anywhere in this repository. */

const H = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const ok = (b, s = 200) => new Response(JSON.stringify(b, null, 1), { status: s, headers: H });

export async function onRequestGet({ request, env }) {
  if (!env.LEADS) return ok({ ok: false, error: "storage is not wired up" }, 503);
  if (!env.ADMIN_TOKEN) return ok({ ok: false, error: "ADMIN_TOKEN is not set on this project yet" }, 503);

  const u = new URL(request.url);
  const given = request.headers.get("x-admin-token") || u.searchParams.get("t") || "";
  /* constant-time-ish compare */
  if (given.length !== env.ADMIN_TOKEN.length) return ok({ ok: false, error: "no" }, 401);
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ env.ADMIN_TOKEN.charCodeAt(i);
  if (diff !== 0) return ok({ ok: false, error: "no" }, 401);

  const want = (u.searchParams.get("kind") || "lead").replace(/[^a-z]/g, "");
  const prefix = want === "sub" ? "sub:" : want === "alert" ? "alert:" : "lead:";
  const limit = Math.min(200, Math.max(1, parseInt(u.searchParams.get("limit") || "60", 10)));

  const list = await env.LEADS.list({ prefix, limit });
  const items = [];
  for (const k of list.keys.reverse()) {
    const v = await env.LEADS.get(k.name);
    if (v) { try { items.push({ key: k.name, ...JSON.parse(v) }) } catch (e) { items.push({ key: k.name, raw: v }) } }
  }
  return ok({ ok: true, kind: prefix.replace(":", ""), count: items.length, more: !list.list_complete, items });
}
