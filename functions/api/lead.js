/* Receives the contact form, the submit-a-property form and the alert sign-up.
   Stores them in the LEADS KV namespace. Nothing is emailed from here: there is
   no credential in this Worker and there is not going to be one. The leads are
   read back through /api/leads with the token Carlos sets himself.

   Keys:
     lead:<iso>:<rand>   a contact enquiry
     sub:<iso>:<rand>    a property submitted for review
     alert:<email>       someone who wants to hear about new listings
     rl:<ip>:<hour>      rate-limit counter, expires on its own
*/

const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const ok = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

const clean = (v, max = 2000) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);
const looksLikeEmail = e => /^[^@\s]+@[^@\s.]+\.[^@\s]{2,}$/.test(e);

export async function onRequestPost({ request, env }) {
  if (!env.LEADS) return ok({ ok: false, error: "storage is not wired up yet" }, 503);

  let data = {};
  try {
    const ct = request.headers.get("content-type") || "";
    if (ct.includes("application/json")) data = await request.json();
    else data = Object.fromEntries((await request.formData()).entries());
  } catch (e) {
    return ok({ ok: false, error: "could not read the form" }, 400);
  }

  /* honeypot: a field no human sees and every crude bot fills */
  if (clean(data.website)) return ok({ ok: true });

  const email = clean(data.email, 180).toLowerCase();
  if (!looksLikeEmail(email)) return ok({ ok: false, error: "that email address does not look right" }, 400);

  const kind = clean(data.kind, 20) || "contact";
  const message = clean(data.message, 4000);
  const url = clean(data.url, 500);
  if (kind === "contact" && !message) return ok({ ok: false, error: "tell us what you need" }, 400);
  if (kind === "submission" && !url) return ok({ ok: false, error: "we need the listing URL" }, 400);

  /* rate limit: five a hour from one address is plenty for a human */
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  const hour = new Date().toISOString().slice(0, 13);
  const rlKey = `rl:${ip}:${hour}`;
  const seen = parseInt((await env.LEADS.get(rlKey)) || "0", 10);
  if (seen >= 5) return ok({ ok: false, error: "that is a lot of messages in an hour. Write to hello@onlybeachfronthomes.com instead." }, 429);
  await env.LEADS.put(rlKey, String(seen + 1), { expirationTtl: 3600 });

  const now = new Date().toISOString();
  const rand = Math.random().toString(36).slice(2, 8);
  const cf = request.cf || {};
  const record = {
    at: now, kind, email,
    name: clean(data.name, 160),
    message, listing_ref: clean(data.ref, 20),
    url, photo: clean(data.photo, 500),
    location: clean(data.loc, 200), price: clean(data.price, 60),
    evidence: clean(data.evidence, 1500), tenure: clean(data.tenure, 300),
    wants_alerts: clean(data.alerts) === "1",
    from_country: cf.country || null,
    page: clean(request.headers.get("referer"), 300),
  };

  const prefix = kind === "submission" ? "sub" : "lead";
  await env.LEADS.put(`${prefix}:${now}:${rand}`, JSON.stringify(record));

  if (record.wants_alerts || kind === "alert") {
    await env.LEADS.put(`alert:${email}`, JSON.stringify({
      at: now, email, from: kind, country: record.location || null, ref: record.listing_ref || null,
      /* what they asked to hear about, from the alert forms on /price-watch/ and /budget/ */
      max_usd: parseInt(clean(data.max, 12), 10) || null,
      wants: clean(data.wants, 40) || "new_and_drops",
      lang: clean(data.lang, 4) || "en",
    }));
  }

  return ok({ ok: true });
}

export const onRequestGet = () => ok({ ok: false, error: "post a form here" }, 405);
