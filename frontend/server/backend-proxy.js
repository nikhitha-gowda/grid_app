export async function proxyToBackend(event, endpoint) {
  const backendBase =
    process.env.BACKEND_URL ||
    (process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:8001"
      : undefined);
  if (!backendBase) {
    throw new Error("The BACKEND_URL Vercel service binding is not configured.");
  }

  const requestHeaders = new Headers();
  const contentType = event.req.headers.get("content-type");
  if (contentType) requestHeaders.set("content-type", contentType);

  const backendUrl = new URL(
    endpoint,
    `${backendBase.replace(/\/+$/, "")}/`,
  );
  const upstream = await fetch(backendUrl, {
    method: "POST",
    headers: requestHeaders,
    body: await event.req.arrayBuffer(),
  });

  const responseHeaders = new Headers();
  const upstreamContentType = upstream.headers.get("content-type");
  if (upstreamContentType) {
    responseHeaders.set("content-type", upstreamContentType);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}
