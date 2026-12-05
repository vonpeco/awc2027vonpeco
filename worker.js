const ALLOWED_ORIGINS = new Set([
  "https://vonpeco.github.io",
  "https://awc2027vonpeco-preview-git-feature-react-b64334-madcapsoru-5271.vercel.app"
]);
const MAL_API = "https://api.myanimelist.net/v2";
const ANIME_METADATA_FIELDS = "id,title,main_picture,alternative_titles,start_date,end_date,mean,rank,popularity,num_list_users,num_scoring_users,nsfw,media_type,status,genres,num_episodes,start_season,broadcast,source,average_episode_duration,rating,studios";

function cors(origin) {
  return {
    ...(ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}
function hexToBytes(hex) {
  return Uint8Array.from(hex.match(/.{2}/g) || [], part => Number.parseInt(part, 16));
}
function bytesToHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}
async function signUpdate(authKey, baseVersion, updatedAt, iv, ciphertext) {
  const key = await crypto.subtle.importKey("raw", hexToBytes(authKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const message = new TextEncoder().encode([baseVersion, updatedAt, iv, ciphertext].join("\n"));
  const signature = await crypto.subtle.sign("HMAC", key, message);
  return bytesToHex(new Uint8Array(signature));
}
function safeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index++) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors(origin) }
  });
}

async function workspaceRoute(request, env, incoming, origin) {
  if (!env.AWC_DB) return json({ error: "Falta configurar el binding D1 AWC_DB en Cloudflare Worker." }, 503, origin);
  const id = incoming.searchParams.get("id") || "";
  if (!/^[a-f0-9]{32}$/.test(id)) return json({ error: "Identificador de sincronización inválido." }, 400, origin);

  const selectCurrent = () => env.AWC_DB.prepare(
    "SELECT version, updated_at, iv, ciphertext, auth_key FROM awc_workspaces WHERE id = ?"
  ).bind(id).first();

  const toRecord = row => row ? {
    version: row.version,
    updatedAt: row.updated_at,
    iv: row.iv,
    ciphertext: row.ciphertext
  } : null;

  if (request.method === "GET") {
    const current = await selectCurrent();
    return json({ version: current?.version ?? 0, record: toRecord(current) }, 200, origin);
  }
  if (request.method !== "PUT") return json({ error: "Method not allowed" }, 405, origin);

  let body;
  try { body = await request.json(); }
  catch { return json({ error: "El cuerpo de sincronización no es JSON válido." }, 400, origin); }

  if (!Number.isInteger(body?.baseVersion) || body.baseVersion < 0 ||
      typeof body?.iv !== "string" || body.iv.length > 128 ||
      typeof body?.ciphertext !== "string" || body.ciphertext.length > 1800000 ||
      typeof body?.updatedAt !== "string" ||
      (body.authKey !== undefined && !/^[a-f0-9]{64}$/.test(body.authKey)) ||
      (body.auth !== undefined && !/^[a-f0-9]{64}$/.test(body.auth))) {
    return json({ error: "El paquete de sincronización está incompleto o supera el tamaño permitido." }, 400, origin);
  }

  const current = await selectCurrent();
  if (!current) {
    if (body.baseVersion !== 0) return json({ conflict: true, version: 0, record: null }, 409, origin);
    if (!body.authKey) return json({ error: "Falta la prueba inicial de la clave de sincronización." }, 403, origin);
    const inserted = await env.AWC_DB.prepare(
      "INSERT INTO awc_workspaces (id, version, updated_at, iv, ciphertext, auth_key) VALUES (?, 1, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING RETURNING version"
    ).bind(id, body.updatedAt, body.iv, body.ciphertext, body.authKey).first();
    if (!inserted) {
      const latest = await selectCurrent();
      return json({ conflict: true, version: latest?.version ?? 0, record: toRecord(latest) }, 409, origin);
    }
    return json({ version: inserted.version, updatedAt: body.updatedAt }, 200, origin);
  }

  if (body.baseVersion !== current.version) return json({ conflict: true, version: current.version, record: toRecord(current) }, 409, origin);
  if (!body.auth) return json({ error: "Falta la firma de autorización." }, 403, origin);
  const expectedAuth = await signUpdate(current.auth_key, body.baseVersion, body.updatedAt, body.iv, body.ciphertext);
  if (!safeEqual(body.auth, expectedAuth)) return json({ error: "La clave de sincronización no es válida." }, 403, origin);

  const updated = await env.AWC_DB.prepare(
    "UPDATE awc_workspaces SET version = version + 1, updated_at = ?, iv = ?, ciphertext = ? WHERE id = ? AND version = ? RETURNING version"
  ).bind(body.updatedAt, body.iv, body.ciphertext, id, body.baseVersion).first();
  if (!updated) {
    const latest = await selectCurrent();
    return json({ conflict: true, version: latest?.version ?? 0, record: toRecord(latest) }, 409, origin);
  }
  return json({ version: updated.version, updatedAt: body.updatedAt }, 200, origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const incoming = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });

    if (incoming.pathname === "/api/workspace") {
      try { return await workspaceRoute(request, env, incoming, origin); }
      catch { return json({ error: "No se pudo acceder al espacio cifrado." }, 500, origin); }
    }

    if (request.method !== "GET") return json({ error: "Method not allowed" }, 405, origin);
    if (!env.MAL_CLIENT_ID) return json({ error: "Falta configurar MAL_CLIENT_ID en Cloudflare Worker Secrets." }, 500, origin);

    let endpoint;
    if (incoming.pathname === "/api/animelist") {
      const user = incoming.searchParams.get("user");
      if (!user || !/^[A-Za-z0-9_-]{1,30}$/.test(user)) return json({ error: "Usuario de MAL inválido." }, 400, origin);
      const offset = Math.max(0, Number.parseInt(incoming.searchParams.get("offset") || "0", 10) || 0);
      endpoint = new URL(MAL_API + "/users/" + encodeURIComponent(user) + "/animelist");
      endpoint.searchParams.set("fields", "list_status," + ANIME_METADATA_FIELDS);
      endpoint.searchParams.set("limit", "1000");
      endpoint.searchParams.set("nsfw", "true");
      endpoint.searchParams.set("offset", String(offset));
    } else if (/^\/api\/anime\/\d+$/.test(incoming.pathname)) {
      const id = incoming.pathname.split("/").pop();
      endpoint = new URL(MAL_API + "/anime/" + id);
      endpoint.searchParams.set("fields", ANIME_METADATA_FIELDS);
    } else if (incoming.pathname === "/api/search") {
      const q = (incoming.searchParams.get("q") || "").trim();
      if (!q) return json({ error: "Falta el término de búsqueda." }, 400, origin);
      endpoint = new URL(MAL_API + "/anime");
      endpoint.searchParams.set("q", q);
      endpoint.searchParams.set("limit", "1");
      endpoint.searchParams.set("fields", ANIME_METADATA_FIELDS);
    } else {
      return json({ error: "Ruta no encontrada." }, 404, origin);
    }

    try {
      const upstream = await fetch(endpoint.toString(), {
        method: "GET",
        headers: { "X-MAL-CLIENT-ID": env.MAL_CLIENT_ID, "Accept": "application/json" }
      });
      const body = await upstream.text();
      return new Response(body, {
        status: upstream.status,
        headers: { "Content-Type": upstream.headers.get("Content-Type") || "application/json", ...cors(origin) }
      });
    } catch {
      return json({ error: "No se pudo conectar con MyAnimeList." }, 502, origin);
    }
  }
};
