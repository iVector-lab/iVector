import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import { sitePath } from "../src/data/site.ts";

const root = resolve("out");
const origin = "http://127.0.0.1:4173";
const basePath = sitePath("/").slice(0, -1);
const contentTypes = {
  ".css": "text/css",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

async function sendNotFound(request, response) {
  if (request.method === "HEAD") {
    response.writeHead(404, { "Content-Type": contentTypes[".html"] }).end();
    return;
  }
  const page = await readFile(resolve(root, "404.html")).catch(error => {
    if (error.code !== "ENOENT") console.error(error);
    return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Page not found</title><h1>Page not found</h1><p><a href="${sitePath("/")}">Back to home</a></p></html>`;
  });
  response.writeHead(404, { "Content-Type": contentTypes[".html"] }).end(page);
}

createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  try {
    const pathname = decodeURIComponent(new URL(request.url, origin).pathname);
    if (!pathname.startsWith(`${basePath}/`)) {
      await sendNotFound(request, response);
      return;
    }
    const pagePath = pathname.slice(basePath.length);
    const destination = resolve(root, `.${pagePath}`, extname(pagePath) ? "" : "index.html");
    const localPath = relative(root, destination);
    if (isAbsolute(localPath) || localPath === ".." || localPath.startsWith(`..${sep}`)) {
      await sendNotFound(request, response);
      return;
    }

    const contents = await readFile(destination);
    response.writeHead(200, { "Content-Type": contentTypes[extname(destination)] ?? "application/octet-stream" });
    response.end(request.method === "HEAD" ? undefined : contents);
  } catch (error) {
    if (error instanceof URIError || ["ENOENT", "EISDIR", "ENOTDIR"].includes(error.code)) {
      await sendNotFound(request, response);
    } else {
      response.writeHead(500).end();
      console.error(error);
    }
  }
}).listen(4173, "127.0.0.1", () => console.log(`Static export available at ${origin}${sitePath("/")}`));
