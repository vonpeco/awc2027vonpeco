const ALLOWED_ORIGINS = new Set([
  "https://awc2027vonpeco-preview-git-feature-react-b64334-madcapsoru-5271.vercel.app"
]);
const MAL_API = "https://api.myanimelist.net/v2";

function isAllowedOrigin(origin) {
  return ALLOWED_ORIGINS.has(origin) ||
    /^https:\/\/awc2027vonpeco-preview(?:-[a-z0-9-]+)?\.vercel\.app$/.test(origin);
}

function cors(origin) {
  return {
    ...(isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...cors(origin)
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const incoming = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (request.method !== "GET") {
      return json({ error: "Method not allowed" }, 405, origin);
    }
    if (!isAllowedOrigin(origin)) {
      return json({ error: "Origin not allowed" }, 403, origin);
    }
    if (!env.MAL_CLIENT_ID) {
      return json({ error: "Falta configurar MAL_CLIENT_ID en Cloudflare Worker Secrets." }, 500, origin);
    }

    let endpoint;
    if (incoming.pathname === "/api/animelist") {
      const user = incoming.searchParams.get("user");
      if (!user || !/^[A-Za-z0-9_-]{1,30}$/.test(user)) {
        return json({ error: "Usuario de MAL inválido." }, 400, origin);
      }
      const offset = Math.max(0, Number.parseInt(incoming.searchParams.get("offset") || "0", 10) || 0);
      endpoint = new URL(MAL_API + "/users/" + encodeURIComponent(user) + "/animelist");
      endpoint.searchParams.set("fields", "list_status");
      endpoint.searchParams.set("limit", "1000");
      endpoint.searchParams.set("nsfw", "true");
      endpoint.searchParams.set("offset", String(offset));
    } else if (/^\/api\/anime\/\d+$/.test(incoming.pathname)) {
      const id = incoming.pathname.split("/").pop();
      endpoint = new URL(MAL_API + "/anime/" + id);
      endpoint.searchParams.set("fields", "id,title,main_picture");
    } else if (incoming.pathname === "/api/search") {
      const q = (incoming.searchParams.get("q") || "").trim();
      if (!q) return json({ error: "Falta el término de búsqueda." }, 400, origin);
      endpoint = new URL(MAL_API + "/anime");
      endpoint.searchParams.set("q", q);
      endpoint.searchParams.set("limit", "1");
      endpoint.searchParams.set("fields", "id,title,main_picture");
    } else {
      return json({ error: "Ruta no encontrada." }, 404, origin);
    }

    try {
      const upstream = await fetch(endpoint.toString(), {
        method: "GET",
        headers: {
          "X-MAL-CLIENT-ID": env.MAL_CLIENT_ID,
          "Accept": "application/json"
        }
      });
      const body = await upstream.text();
      return new Response(body, {
        status: upstream.status,
        headers: {
          "Content-Type": upstream.headers.get("Content-Type") || "application/json",
          "Cache-Control": "no-store",
          ...cors(origin)
        }
      });
    } catch {
      return json({ error: "No se pudo conectar con MyAnimeList." }, 502, origin);
    }
  }
};
