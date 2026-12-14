const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 8080;
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

function sendFile(res, filePath, statusCode = 200) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const headers = { "Content-Type": contentType };

  if (path.basename(filePath) === "config.json") {
    headers["Cache-Control"] = "no-store";
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Internal Server Error");
      return;
    }
    res.writeHead(statusCode, headers);
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  let reqPath = decodeURIComponent(reqUrl.pathname);

  if (reqPath === "/") {
    reqPath = "/index.html";
  }

  // Block hidden/config files like .git or server.js
  if (reqPath.includes("/.") || reqPath === "/server.js" || reqPath === "/package.json") {
    const notFoundPath = path.join(ROOT_DIR, "404.html");
    return sendFile(res, notFoundPath, 404);
  }

  const resolvedPath = path.resolve(ROOT_DIR, "." + reqPath);
  if (!resolvedPath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.stat(resolvedPath, (err, stats) => {
    if (!err && stats.isFile()) {
      sendFile(res, resolvedPath, 200);
      return;
    }

    // Try appending .html for clean URLs (e.g. /about -> /about.html)
    const htmlFallback = resolvedPath + ".html";
    fs.stat(htmlFallback, (htmlErr, htmlStats) => {
      if (!htmlErr && htmlStats.isFile()) {
        sendFile(res, htmlFallback, 200);
        return;
      }

      const notFoundPath = path.join(ROOT_DIR, "404.html");
      sendFile(res, notFoundPath, 404);
    });
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
