// Runs for pages and videos (run_worker_first in wrangler.jsonc). Images, fonts and other files are served straight from dist.
import google from "../public/googled2a2480c47a11b46.html";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // Only for the real address, so the local copy still works without https.
    if (url.protocol === "http:" && url.hostname === "opencam.app") {
      url.protocol = "https:";
      return Response.redirect(url.href, 301);
    }
    // Google Search Console checks this exact address, which static hosting would redirect.
    if (url.pathname === "/googled2a2480c47a11b46.html") {
      return new Response(google, { headers: { "content-type": "text/html; charset=utf-8" } });
    }
    const response = await env.ASSETS.fetch(request);
    return url.pathname.startsWith("/videos/") ? partial(request, response) : response;
  },
};

// Safari only plays a video from a server that can send part of a file, which static hosting on Workers doesn't do.
async function partial(request, response) {
  if (response.status !== 200) return response;
  const headers = new Headers(response.headers);
  headers.set("accept-ranges", "bytes");
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  const ifRange = request.headers.get("if-range");
  if (request.method !== "GET" || !range || (!range[1] && !range[2]) || (ifRange && ifRange !== headers.get("etag"))) {
    return new Response(response.body, { status: 200, headers });
  }
  const file = await response.arrayBuffer();
  const size = file.byteLength;
  // "-500" means the last 500 bytes.
  const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
  headers.delete("content-length");
  if (start > end) {
    headers.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("content-range", `bytes ${start}-${end}/${size}`);
  return new Response(file.slice(start, end + 1), { status: 206, headers });
}
