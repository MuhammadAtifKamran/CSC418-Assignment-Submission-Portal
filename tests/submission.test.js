"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

function createPortalDocument() {
  document.body.innerHTML = `
    <div id="statusMessage" class="status-message" role="alert"></div>
    <form id="submissionForm" novalidate>
      <input type="text" id="studentName" name="studentName">
      <small id="studentNameError"></small>
      <input type="text" id="registrationNumber" name="registrationNumber">
      <small id="registrationNumberError"></small>
      <input type="text" id="assignmentTitle" name="assignmentTitle">
      <small id="assignmentTitleError"></small>
      <input type="url" id="submissionUrl" name="submissionUrl">
      <small id="submissionUrlError"></small>
      <button type="submit">Submit Assignment</button>
      <button type="reset" id="resetButton">Reset Form</button>
    </form>
    <span id="submissionCount">0 submissions</span>
    <button type="button" id="clearAllButton">Clear All</button>
    <div id="emptyState">No submissions saved</div>
    <div id="tableContainer" hidden>
      <table><tbody id="submissionTableBody"></tbody></table>
    </div>
  `;
}

function setFormValues({
  studentName = "",
  registrationNumber = "",
  assignmentTitle = "",
  submissionUrl = ""
}) {
  document.getElementById("studentName").value = studentName;
  document.getElementById("registrationNumber").value = registrationNumber;
  document.getElementById("assignmentTitle").value = assignmentTitle;
  document.getElementById("submissionUrl").value = submissionUrl;
}

function submitForm() {
  const form = document.getElementById("submissionForm");
  form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

async function flushPromises() {
  await new Promise((resolve) => setTimeout(resolve, 25));
}

describe("CSC418 Assignment Submission Portal", () => {
  let tempDir;
  let server;
  let baseUrl;
  let dataFile;

  beforeEach(async () => {
    jest.resetModules();

    // Isolated temporary directory so tests NEVER touch real data
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "csc418-test-"));
    process.env.DATA_DIR = tempDir;
    process.env.PORT = "0";

    const serverModule = require("../server.js");
    dataFile = serverModule.DATA_FILE;
    server = serverModule.createServer();

    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    baseUrl = `http://127.0.0.1:${port}`;

    // Use Node's built-in http module so relative fetch("/api/...") works in jsdom
    global.fetch = (url, options = {}) => {
      const target = new URL(
        typeof url === "string" && url.startsWith("/") ? baseUrl + url : url
      );
      return new Promise((resolve, reject) => {
        const req = http.request(
          target,
          { method: options.method || "GET", headers: options.headers || {} },
          (res) => {
            let data = "";
            res.on("data", (chunk) => (data += chunk));
            res.on("end", () => {
              resolve({
                ok: res.statusCode >= 200 && res.statusCode < 300,
                status: res.statusCode,
                json: () => Promise.resolve(data ? JSON.parse(data) : {}),
                text: () => Promise.resolve(data)
              });
            });
          }
        );
        req.on("error", reject);
        if (options.body) req.write(options.body);
        req.end();
      });
    };

    createPortalDocument();
    window.confirm = jest.fn(() => true);

    require("../public/validation.js");
    require("../public/app.js");
    await flushPromises();
  });

  afterEach(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
    document.body.innerHTML = "";
    delete process.env.DATA_DIR;
    delete process.env.PORT;
  });

  function readTempSubmissions() {
    if (!fs.existsSync(dataFile)) return [];
    return JSON.parse(fs.readFileSync(dataFile, "utf8"));
  }

  test("complete details and a valid submission URL are saved and displayed", async () => {
    setFormValues({
      studentName: "Muhammad Atif Kamran",
      registrationNumber: "FA23-BSE-039",
      assignmentTitle: "CSC418 DevOps Lab Midterm",
      submissionUrl: "https://github.com/MuhammadAtifKamran/CSC418-Assignment-Submission-Portal"
    });

    submitForm();
    await flushPromises();

    const saved = readTempSubmissions();
    const tableBody = document.getElementById("submissionTableBody");
    const statusMessage = document.getElementById("statusMessage");

    // INTENTIONAL DEFECT (Task 6) - revert 2 back to 1 in Step 3
    expect(saved).toHaveLength(2);
    expect(saved[0].registrationNumber).toBe("FA23-BSE-039");
    expect(saved[0].submissionUrl).toBe(
      "https://github.com/MuhammadAtifKamran/CSC418-Assignment-Submission-Portal"
    );
    expect(tableBody.rows).toHaveLength(1);
    expect(tableBody.textContent).toContain("Muhammad Atif Kamran");
    expect(tableBody.textContent).toContain("FA23-BSE-039");
    expect(tableBody.textContent).toContain("CSC418 DevOps Lab Midterm");
    expect(statusMessage.textContent).toBe("Assignment submitted and saved successfully.");
  });

  test("missing registration number is rejected with a validation message", async () => {
    setFormValues({
      studentName: "Muhammad Atif Kamran",
      registrationNumber: "",
      assignmentTitle: "CSC418 DevOps Lab Midterm",
      submissionUrl: "https://github.com/MuhammadAtifKamran/CSC418-Assignment-Submission-Portal"
    });

    submitForm();
    await flushPromises();

    const saved = readTempSubmissions();
    const registrationError = document.getElementById("registrationNumberError");
    const tableBody = document.getElementById("submissionTableBody");

    expect(saved).toHaveLength(0);
    expect(registrationError.textContent).toBe("Registration number is required.");
    expect(tableBody.rows).toHaveLength(0);
  });

  test("invalid submission URL is rejected and is not saved", async () => {
    setFormValues({
      studentName: "Muhammad Atif Kamran",
      registrationNumber: "FA23-BSE-039",
      assignmentTitle: "CSC418 DevOps Lab Midterm",
      submissionUrl: "not-a-valid-link"
    });

    submitForm();
    await flushPromises();

    const saved = readTempSubmissions();
    const submissionUrlError = document.getElementById("submissionUrlError");
    const tableBody = document.getElementById("submissionTableBody");

    expect(saved).toHaveLength(0);
    expect(submissionUrlError.textContent).toBe(
      "Enter a valid URL starting with http:// or https://."
    );
    expect(tableBody.rows).toHaveLength(0);
  });
});
