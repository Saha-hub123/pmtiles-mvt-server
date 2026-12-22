import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PMTiles } from "pmtiles";

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 8000);
const pmtilesCache = new Map();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".geojson": "application/geo+json",
  ".pmtiles": "application/vnd.pmtiles",
  ".mvt": "application/vnd.mapbox-vector-tile",
  ".pbf": "application/vnd.mapbox-vector-tile"
};

class FileSource {
  constructor(filePath) {
    this.filePath = filePath;
  }

  getKey() {
    return this.filePath;
  }

  async getBytes(offset, length) {
    const file = await fs.promises.open(this.filePath, "r");
    try {
      const buffer = Buffer.alloc(length);
      const { bytesRead } = await file.read(buffer, 0, length, offset);
      return { data: buffer.subarray(0, bytesRead).buffer };
    } finally {
      await file.close();
    }
  }
}

function setCors(response) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Range, Content-Type, Accept");
  response.setHeader("Access-Control-Expose-Headers", "Content-Range, Accept-Ranges, Content-Length");
  response.setHeader("Accept-Ranges", "bytes");
}

function safeArchivePath(archiveName) {
  const normalized = path.basename(decodeURIComponent(archiveName));
  return path.join(root, "sample-data", normalized.endsWith(".pmtiles") ? normalized : `${normalized}.pmtiles`);
}

async function getPMTiles(archiveName) {
  const archivePath = safeArchivePath(archiveName);
  if (!pmtilesCache.has(archivePath)) {
    await fs.promises.access(archivePath, fs.constants.R_OK);
    pmtilesCache.set(archivePath, new PMTiles(new FileSource(archivePath)));
  }
  return pmtilesCache.get(archivePath);
}

async function serveStatic(request, response, pathname) {
  const relativePath = pathname === "/" ? "index.html" : decodeURIComponent(pathname).replace(/^\/+/, "");
  const filePath = path.resolve(root, relativePath);

  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  let stat;
  try {
    stat = await fs.promises.stat(filePath);
  } catch {
    response.writeHead(404);
    response.end("Not Found");
    return;
  }

  if (!stat.isFile()) {
    response.writeHead(404);
    response.end("Not Found");
    return;
  }

  setCors(response);
  const mime = mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream";
  response.setHeader("Content-Type", mime);
  response.setHeader("Cache-Control", filePath.endsWith(".pmtiles") ? "public, max-age=3600" : "no-cache");

  if (request.method === "HEAD") {
    response.setHeader("Content-Length", stat.size);
    response.writeHead(200);
    response.end();
    return;
  }

  const range = request.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match) {
      response.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
      response.end();
      return;
    }

    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Number(match[2]) : stat.size - 1;
    if (start >= stat.size || end < start) {
      response.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
      response.end();
      return;
    }

    const cappedEnd = Math.min(end, stat.size - 1);
    const stream = fs.createReadStream(filePath, { start, end: cappedEnd });
    response.writeHead(206, {
      "Content-Range": `bytes ${start}-${cappedEnd}/${stat.size}`,
      "Content-Length": cappedEnd - start + 1
    });
    stream.pipe(response);
    return;
  }

  response.setHeader("Content-Length", stat.size);
  response.writeHead(200);
  fs.createReadStream(filePath).pipe(response);
}

async function serveTile(request, response, url) {
  const tileMatch = /^\/([^/]+)\/(\d+)\/(\d+)\/(\d+)\.(?:mvt|pbf)$/.exec(url.pathname);
  if (tileMatch) {
    const [, archiveName, zText, xText, yText] = tileMatch;
    try {
      const pmtiles = await getPMTiles(archiveName);
      const tile = await pmtiles.getZxy(Number(zText), Number(xText), Number(yText));
      setCors(response);
      if (!tile) {
        response.writeHead(204, { "Cache-Control": "public, max-age=86400" });
        response.end();
        return;
      }

      const headers = {
        "Content-Type": "application/vnd.mapbox-vector-tile",
        "Cache-Control": "public, max-age=86400"
      };
      if (tile.compression === "gzip") {
        headers["Content-Encoding"] = "gzip";
      }
      response.writeHead(200, headers);
      response.end(Buffer.from(tile.data));
    } catch (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: error.code === "ENOENT" ? "Archive not found" : error.message }));
    }
    return true;
  }

  const tileJsonMatch = /^\/([^/]+)\.json$/.exec(url.pathname);
  if (tileJsonMatch) {
    const archiveName = tileJsonMatch[1];
    try {
      const pmtiles = await getPMTiles(archiveName);
      const header = await pmtiles.getHeader();
      const metadata = await pmtiles.getMetadata();
      const tileJson = {
        tilejson: "3.0.0",
        name: archiveName,
        description: metadata.description || `MVT Tile Server for ${archiveName}`,
        scheme: "xyz",
        tiles: [`${url.origin}/${archiveName}/{z}/{x}/{y}.mvt`],
        minzoom: header.minZoom,
        maxzoom: header.maxZoom,
        bounds: [header.minLon, header.minLat, header.maxLon, header.maxLat],
        center: [header.centerLon, header.centerLat, header.centerZoom],
        vector_layers: metadata.vector_layers || []
      };
      setCors(response);
      response.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=86400"
      });
      response.end(JSON.stringify(tileJson));
    } catch (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: error.code === "ENOENT" ? "Archive not found" : error.message }));
    }
    return true;
  }

  return false;
}

const server = http.createServer(async (request, response) => {
  try {
    if (request.method === "OPTIONS") {
      setCors(response);
      response.writeHead(204);
      response.end();
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      setCors(response);
      response.writeHead(405);
      response.end("Method Not Allowed");
      return;
    }

    const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
    if (await serveTile(request, response, url)) return;
    await serveStatic(request, response, url.pathname);
  } catch (error) {
    console.error("Request failed:", error);
    if (!response.headersSent) {
      setCors(response);
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "Internal Server Error" }));
    } else {
      response.destroy();
    }
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`PMTiles MVT server listening on port ${port}`);
});
