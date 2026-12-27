const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "submissions.json");
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

function ensureStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]", "utf8");
  }
}

function readSubmissions() {
  ensureStorage();
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSubmissions(list) {
  ensureStorage();
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), "utf8");
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function isValidUrl(value) {
  if (!value || typeof value !== "string") return false;
  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function createServer() {
  ensureStorage();

  return http.createServer(async (req, res) => {
    const urlPath = (req.url || "/").split("?")[0];

    // Health check endpoint
    if (req.method === "GET" && urlPath === "/health") {
      return sendJson(res, 200, { status: "ok", dataDir: DATA_DIR });
    }

    // API: Get all submissions
    if (req.method === "GET" && urlPath === "/api/submissions") {
      return sendJson(res, 200, readSubmissions());
    }

    // API: Create a new submission
    if (req.method === "POST" && urlPath === "/api/submissions") {
      try {
        const raw = await readBody(req);
        const data = JSON.parse(raw || "{}");

        const studentName = (data.studentName || "").trim();
        const registrationNumber = (data.registrationNumber || "").trim();
        const assignmentTitle = (data.assignmentTitle || "").trim();
        const submissionUrl = (data.submissionUrl || "").trim();

        const errors = {};
        if (!studentName) errors.studentName = "Student name is required.";
        if (!registrationNumber) errors.registrationNumber = "Registration number is required.";
        if (!assignmentTitle) errors.assignmentTitle = "Assignment title is required.";
        if (!submissionUrl || !isValidUrl(submissionUrl)) {
          errors.submissionUrl = "Enter a valid URL starting with http:// or https://.";
        }

        if (Object.keys(errors).length > 0) {
          return sendJson(res, 400, { error: "Validation failed.", errors });
        }

        const submissions = readSubmissions();
        const newEntry = {
          id: Date.now().toString() + "-" + Math.random().toString(36).slice(2, 8),
          studentName,
          registrationNumber,
          assignmentTitle,
          submissionUrl,
          submittedAt: new Date().toISOString()
        };

        submissions.unshift(newEntry);
        writeSubmissions(submissions);
        return sendJson(res, 201, newEntry);
      } catch {
        return sendJson(res, 400, { error: "Invalid JSON payload." });
      }
    }

    // API: Delete one submission by id
    if (req.method === "DELETE" && urlPath.startsWith("/api/submissions/")) {
      const id = decodeURIComponent(urlPath.replace("/api/submissions/", ""));
      const submissions = readSubmissions();
      const filtered = submissions.filter((item) => item.id !== id);
      writeSubmissions(filtered);
      return sendJson(res, 200, { deleted: true, remaining: filtered.length });
    }

    // API: Clear all submissions
    if (req.method === "DELETE" && urlPath === "/api/submissions") {
      writeSubmissions([]);
      return sendJson(res, 200, { cleared: true });
    }

    // Static files
    const safePath = urlPath === "/" ? "/index.html" : urlPath;
    const filePath = path.join(PUBLIC_DIR, path.normalize(safePath));

    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not Found");
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": contentType });
    fs.createReadStream(filePath).pipe(res);
  });
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`Assignment Submission Portal running at http://${HOST}:${PORT}`);
    console.log(`Data directory: ${DATA_DIR}`);
  });
}

module.exports = { createServer, DATA_DIR, DATA_FILE, PORT, HOST };
