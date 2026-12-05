const ALLOWED_ORIGINS = new Set([
  "https://vonpeco.github.io",
  "https://awc2027vonpeco-preview-git-feature-react-b64334-madcapsoru-5271.vercel.app"
]);

function isAllowedOrigin(origin) {
  return ALLOWED_ORIGINS.has(origin) || /^https:\/\/awc2027vonpeco-preview(?:-[a-z0-9-]+)?\.vercel\.app$/.test(origin);
}

function cors(origin) {
  return {
    ...(isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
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


async function handlePublication(request, env, url, origin) {
  if (!env.AWC_DB) return json({ error: "Falta configurar el binding D1 AWC_DB." }, 503, origin);
  if (request.method === "GET") {
    const slug = url.searchParams.get("slug") || "";
    if (!/^[a-z0-9-]{3,48}$/.test(slug)) return json({ error: "Identificador público inválido." }, 400, origin);
    const row = await env.AWC_DB.prepare(
      "SELECT payload, updated_at FROM awc_publications WHERE slug = ?"
    ).bind(slug).first();
    if (!row) return json({ error: "Esta publicación no existe o no está disponible." }, 404, origin);
    try {
      return json({ publication: JSON.parse(row.payload), updatedAt: row.updated_at }, 200, origin);
    } catch {
      return json({ error: "La publicación guardada no es válida." }, 500, origin);
    }
  }
  if (request.method !== "PUT") return json({ error: "Method not allowed" }, 405, origin);
  const id = url.searchParams.get("id") || "";
  if (!/^[a-f0-9]{32}$/.test(id)) return json({ error: "Identificador de sincronización inválido." }, 400, origin);
  let body;
  try { body = await request.json(); } catch { return json({ error: "El cuerpo no es JSON válido." }, 400, origin); }
  const slug = body?.slug || "";
  const updatedAt = body?.updatedAt || "";
  const payload = body?.publication;
  if (!/^[a-z0-9-]{3,48}$/.test(slug) || typeof updatedAt !== "string" ||
      !payload || typeof payload !== "object" || !Array.isArray(payload.challenges)) {
    return json({ error: "La publicación está incompleta." }, 400, origin);
  }
  const serialized = JSON.stringify(payload);
  if (serialized.length > 500000) return json({ error: "La publicación supera el tamaño permitido." }, 413, origin);
  const workspace = await env.AWC_DB.prepare(
    "SELECT auth_key FROM awc_workspaces WHERE id = ?"
  ).bind(id).first();
  if (!workspace) return json({ error: "No existe un espacio sincronizado para autorizar esta publicación." }, 404, origin);
  const expected = await signUpdate(workspace.auth_key, 0, updatedAt, slug, serialized);
  if (!safeEqual(body.auth, expected)) return json({ error: "La autorización de publicación no es válida." }, 403, origin);
  const result = await env.AWC_DB.prepare(
    "INSERT INTO awc_publications (slug, workspace_id, updated_at, payload) VALUES (?, ?, ?, ?) ON CONFLICT(slug) DO UPDATE SET workspace_id = excluded.workspace_id, updated_at = excluded.updated_at, payload = excluded.payload WHERE awc_publications.workspace_id = excluded.workspace_id RETURNING slug"
  ).bind(slug, id, updatedAt, serialized).first();
  if (!result) return json({ error: "Ese enlace público ya pertenece a otro espacio." }, 409, origin);
  return json({ ok: true, slug, updatedAt }, 200, origin);
}

function hexToBytes(hex) {
  return Uint8Array.from(hex.match(/.{2}/g) || [], part => Number.parseInt(part, 16));
}

function bytesToHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

async function signUpdate(authKey, baseVersion, updatedAt, iv, ciphertext) {
  const key = await crypto.subtle.importKey(
    "raw",
    hexToBytes(authKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const message = new TextEncoder().encode([baseVersion, updatedAt, iv, ciphertext].join("\n"));
  return bytesToHex(new Uint8Array(await crypto.subtle.sign("HMAC", key, message)));
}

function safeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

async function handleWorkspace(request, env, url, origin) {
  if (!env.AWC_DB) return json({ error: "Falta configurar el binding D1 AWC_DB." }, 503, origin);

  const id = url.searchParams.get("id") || "";
  if (!/^[a-f0-9]{32}$/.test(id)) {
    return json({ error: "Identificador de sincronización inválido." }, 400, origin);
  }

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
  try {
    body = await request.json();
  } catch {
    return json({ error: "El cuerpo no es JSON válido." }, 400, origin);
  }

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

  if (body.baseVersion !== current.version) {
    return json({ conflict: true, version: current.version, record: toRecord(current) }, 409, origin);
  }
  if (!body.auth) return json({ error: "Falta la firma de autorización." }, 403, origin);

  const expectedAuth = await signUpdate(
    current.auth_key, body.baseVersion, body.updatedAt, body.iv, body.ciphertext
  );
  if (!safeEqual(body.auth, expectedAuth)) {
    return json({ error: "La clave de sincronización no es válida." }, 403, origin);
  }

  const updated = await env.AWC_DB.prepare(
    "UPDATE awc_workspaces SET version = version + 1, updated_at = ?, iv = ?, ciphertext = ? WHERE id = ? AND version = ? RETURNING version"
  ).bind(body.updatedAt, body.iv, body.ciphertext, id, body.baseVersion).first();

  if (!updated) {
    const latest = await selectCurrent();
    return json({ conflict: true, version: latest?.version ?? 0, record: toRecord(latest) }, 409, origin);
  }

  return json({ version: updated.version, updatedAt: body.updatedAt }, 200, origin);
}

async function handleLikes(request,env,url,origin){
 if(!env.AWC_DB)return json({error:"Servicio no disponible"},503,origin);
 const slug=url.searchParams.get("slug")||"",post=url.searchParams.get("post")||"",visitor=url.searchParams.get("visitor")||"";
 if(!/^[a-z0-9-]{3,48}$/.test(slug)||!post||post.length>128||!/^[a-f0-9-]{36}$/.test(visitor))return json({error:"Solicitud inválida"},400,origin);
 const db=env.AWC_DB;
 const row=await db.prepare("SELECT payload FROM awc_publications WHERE slug=?").bind(slug).first();
 if(!row||!JSON.parse(row.payload).feedPosts?.some(p=>p.id===post&&p.visibility!=="private"))return json({error:"Publicación no disponible"},404,origin);
 if(request.method==="POST"){
  if(!isAllowedOrigin(origin))return json({error:"No autorizado"},403,origin);
  const raw=await request.text();if(raw.length>128)return json({error:"Solicitud inválida"},400,origin);
  let body;try{body=JSON.parse(raw)}catch{return json({error:"Solicitud inválida"},400,origin)}
  if(typeof body?.liked!=="boolean")return json({error:"Solicitud inválida"},400,origin);
  if(body.liked)await db.prepare("INSERT INTO feed_likes(slug,post_id,visitor) VALUES(?,?,?) ON CONFLICT DO NOTHING").bind(slug,post,visitor).run();
  else await db.prepare("DELETE FROM feed_likes WHERE slug=? AND post_id=? AND visitor=?").bind(slug,post,visitor).run();
 }else if(request.method!=="GET")return json({error:"Método inválido"},405,origin);
 const result=await db.prepare("SELECT COUNT(*) AS count,COALESCE(MAX(CASE WHEN visitor=? THEN 1 ELSE 0 END),0) AS liked FROM feed_likes WHERE slug=? AND post_id=?").bind(visitor,slug,post).first();
 return json({count:result.count,liked:result.liked===1},200,origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    if (url.pathname === "/api/likes") {
      try { return await handleLikes(request,env,url,origin); } catch { return json({error:"Reacciones no disponibles"},503,origin); }
    }
    if (url.pathname === "/api/publication") {
      try { return await handlePublication(request, env, url, origin); }
      catch { return json({ error: "No se pudo acceder a la publicación." }, 500, origin); }
    }
    if (url.pathname !== "/api/workspace") {
      return json({ error: "Ruta no encontrada." }, 404, origin);
    }

    try {
      return await handleWorkspace(request, env, url, origin);
    } catch {
      return json({ error: "No se pudo acceder al espacio cifrado." }, 500, origin);
    }
  }
};
