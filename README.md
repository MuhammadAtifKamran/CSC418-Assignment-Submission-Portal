# CSC418 Assignment Submission Portal — Containerised CI/CD

A web-based assignment submission portal developed for **CSC418 — DevOps for Cloud Computing** at **COMSATS University Islamabad, Attock Campus**. This repository implements the **Lab Final Examination** architecture: containerised deployment with **Dockerfile** and **Docker Compose**, persistent named volume storage, automated **Jest** testing inside containers, an automated **Jenkins CI/CD** pipeline triggered via GitHub webhooks, **Docker Hub** image publishing, and **health-checked deployment**.

## Student & Repository Information

| Field | Details |
| :--- | :--- |
| **Student Name** | Muhammad Atif Kamran |
| **Registration Number** | FA23-BSE-039 |
| **Course** | CSC418 — DevOps for Cloud Computing |
| **Instructor** | Sir Muhammad Kamran |
| **Campus** | COMSATS University Islamabad, Attock Campus |
| **GitHub Repository** | https://github.com/MuhammadAtifKamran/CSC418-Assignment-Submission-Portal |
| **Docker Hub Image** | https://hub.docker.com/r/muhammadatifkamran/fa23-bse-039-portal |

---

## Project Overview & Features

The portal allows students to submit and manage assignment entries containing:

- Student name
- Registration number
- Assignment title
- Submission URL (validated for HTTP/HTTPS)

### Key Features

- Required-field, registration-number, and submission-URL validation
- Server-side file persistence inside a configurable data directory (`DATA_DIR`, e.g. `data/submissions.json`)
- Network binding on `0.0.0.0` for container accessibility
- Saved submissions table with delete and clear-all controls
- Responsive web interface
- Automated Jest test suite executed in isolated temporary storage (never modifying live portal data)

---

## Technology Stack

- **Application:** Node.js (`node:22-alpine` in containers), HTML5, CSS3, JavaScript
- **Testing:** Jest (`jest --runInBand`) with JUnit XML reporting in Jenkins
- **Containerisation:** Docker (Dockerfile + `.dockerignore`), Docker Compose (`compose.yaml`), Named Volumes
- **CI/CD & Registry:** Jenkins (`Jenkinsfile`, Pipeline script from SCM), Git, GitHub Webhooks, Docker Hub
- **Webhook Tunnel (Local Jenkins):** `localtunnel`

---

## Environment Variables & Storage

| Variable | Container Value | Purpose |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port on which the portal listens (`http://0.0.0.0:3000`) |
| `DATA_DIR` | `/data` | Directory holding persisted submission data |

- **Persistent Named Volume:** `fa23-bse-039-portal-data` (mounted at `/data`)
- **Host Volume Mountpoint (Linux / Docker Engine):** `/var/lib/docker/volumes/fa23-bse-039-portal-data/_data`
- Automated tests use isolated temporary storage and never overwrite live submissions in `fa23-bse-039-portal-data`.

---

## Project Structure

```text
CSC418-Lab-Midterm
├── .github/
│   └── workflows/               # Legacy midterm GitHub Actions workflow (not assessed)
├── data/
│   └── submissions.json         # File-backed submission storage (mounted via volume in Docker)
├── public/
│   ├── app.js
│   ├── index.html
│   ├── styles.css
│   └── validation.js
├── receiver/                    # Legacy midterm HTTP report receiver (not assessed)
├── tests/
│   └── submission.test.js       # Jest automated tests (3 required scenarios)
├── .dockerignore
├── .gitignore
├── compose.yaml                 # Docker Compose config (portal + test services + healthcheck)
├── Dockerfile                   # Multi-step Node 22 Alpine container definition
├── Jenkinsfile                  # Declarative Jenkins CI/CD pipeline
├── package.json
├── package-lock.json
├── README.md
└── server.js
```

---

## Dockerfile vs Docker Compose Summary

| Requirement | Dockerfile Method | Docker Compose Method |
| :--- | :--- | :--- |
| Build the image | `docker build` | `build:` entry of the `portal` service |
| Start the portal | `docker run` with `-p 3000:3000` | `docker compose up -d` |
| Persist submissions | Named volume mounted with `-v` | Named volume declared under `volumes:` |
| Run automated tests | `docker run --rm <image> npm test` | `docker compose run --rm test` |

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (includes Docker Engine and Docker Compose)
- Node.js (for running locally without Docker)
- Git and a modern web browser

---

## Local Run (Without Docker)

```bash
# Install dependencies
npm ci

# Run automated tests
npm test

# Start the server (listens at [http://0.0.0.0:3000](http://0.0.0.0:3000))
npm start
```

Open `http://localhost:3000` in your browser. Press `Ctrl+C` to stop the server.

---

## Method 1: Run with Dockerfile

```bash
# 1. Build the Docker image (uses node:22-alpine and .dockerignore)
docker build -t fa23-bse-039-portal:v1 .

# 2. Start the portal container with a named volume
docker run -d --name portal-v1 \
  -p 3000:3000 \
  -v fa23-bse-039-portal-data:/data \
  -e PORT=3000 \
  -e DATA_DIR=/data \
  fa23-bse-039-portal:v1

# 3. Verify the running container
docker ps

# 4. Prove persistence (replace the container while keeping the same volume)
docker rm -f portal-v1
docker run -d --name portal-v2 \
  -p 3000:3000 \
  -v fa23-bse-039-portal-data:/data \
  -e PORT=3000 \
  -e DATA_DIR=/data \
  fa23-bse-039-portal:v1

# 5. Run automated tests inside the built image
docker run --rm fa23-bse-039-portal:v1 npm test
```

Open `http://localhost:3000` after step 2 to save a submission, and refresh after step 4 to confirm the saved submission persists across container replacement.

---

## Method 2: Run with Docker Compose

> **First-time setup note:** Because `fa23-bse-039-portal-data` is used as a shared named volume across standalone Docker and Compose runs, ensure it exists on a fresh machine before running Compose:
> ```bash
> docker volume create fa23-bse-039-portal-data
> ```

```bash
# 1. Validate the Compose configuration
docker compose config --quiet

# 2. Build and start the portal service in the background
docker compose up -d --build

# 3. Check container status (including health status)
docker compose ps

# 4. Run automated tests through the Compose test service
docker compose run --rm test

# 5. Prove persistence across teardown and restart
docker compose down
docker compose up -d

# 6. Inspect the persistent named volume
docker volume ls
docker volume inspect fa23-bse-039-portal-data
```

### What `docker compose down -v` Does

- For **Compose-managed** named volumes, `docker compose down -v` stops and removes containers, networks, **and deletes the named volumes**, permanently wiping all saved submissions.
- If a volume is created externally and declared `external: true` in `compose.yaml`, Compose treats it as externally managed and does not delete it during `docker compose down -v`.

---

## Automated Test Scenarios

Running `npm test` (locally, with `docker run`, or with `docker compose run --rm test`) executes `tests/submission.test.js` and verifies:

1. Complete details and a valid submission URL are saved and displayed.
2. Missing registration number is rejected with a validation message.
3. Invalid submission URL is rejected and is not saved.

---

## Bonus Task 1: Docker Hub Image Registry

The Jenkins pipeline publishes passing builds to Docker Hub tagged with both the short Git commit SHA and `latest` (e.g., `2ed6f4b` and `latest`, `linux/amd64`).

```bash
# Pull the published image
docker pull muhammadatifkamran/fa23-bse-039-portal:latest

# Or pull a specific commit-SHA tag
docker pull muhammadatifkamran/fa23-bse-039-portal:2ed6f4b

# Run directly from the pulled image with the persistent volume
docker run -d --name fa23-bse-039-portal \
  -p 3000:3000 \
  -v fa23-bse-039-portal-data:/data \
  -e PORT=3000 \
  -e DATA_DIR=/data \
  muhammadatifkamran/fa23-bse-039-portal:latest
```

Image repository: https://hub.docker.com/r/muhammadatifkamran/fa23-bse-039-portal

---

## Jenkins CI/CD Pipeline (`CSC418-Portal-CI`)

- **Job Type:** Pipeline script from SCM (`Jenkinsfile` from `main` branch)
- **Agent:** `fa23-bse-039-linux` (Docker container `fa23-bse-039-jenkins-agent` with `/var/run/docker.sock` mounted)
- **Trigger:** GitHub Push Webhook (`application/json`, SSL enabled) relayed to local Jenkins via HTTPS tunnel:
  ```bash
  npx localtunnel --port 8081
  ```
  Webhook Payload URL format: `https://<tunnel-url>/github-webhook/`
- **Credentials:** Docker Hub username and Personal Access Token (Repo Read & Write) stored in Jenkins Credentials Store under ID **`dockerhub-creds`** (masked in logs via `withCredentials`; never committed to Git).

### Pipeline Stages

1. **Checkout SCM:** Pulls the latest commit from GitHub.
2. **Check Docker:** Verifies Docker CLI/Engine access by printing `docker version` and `docker compose version`.
3. **Build:** Builds `Dockerfile` and tags the image with `<build-number>-<short-sha>` and `latest`.
4. **Test with Docker:** Runs Jest tests inside a temporary container created from the built image and archives JUnit XML results.
5. **Test with Compose:** Runs the same tests via `docker compose run --rm test`.
6. **Push to Docker Hub *(Bonus 1)*:** Logs in securely using `dockerhub-creds`, pushes `<short-sha>` and `latest` tags, and avoids printing secrets.
7. **Deploy:** Runs only if all previous stages succeed; replaces `fa23-bse-039-portal` with `docker compose up -d --no-build portal`, preserving `fa23-bse-039-portal-data`.
8. **Health Check *(Bonus 2)*:** Confirms the container reaches `healthy` status and returns HTTP `200` on `http://fa23-bse-039-portal:3000/` over the Compose Docker network; fails the build otherwise.
9. **Post Actions:** Cleans up temporary/stopped containers with `docker container prune -f`.

### Verified Pipeline History

| Build | Commit | Result | Highlights |
| :--- | :--- | :--- | :--- |
| `#1` | `bf205f6` | Success | Webhook auto-trigger & `Check Docker` (`docker version`, `docker compose version`) |
| `#3` | `874662a` | Success | Full pipeline: Build, Docker Test, Compose Test, Deploy & JUnit XML reporting |
| `#4` | `5bbb246` | Failed | Intentional defect caught (1 test failure); `Deploy` skipped; saved portal data intact |
| `#5` | `5dffffb` | Success | Defect fixed; auto-redeployed; all 3 saved submissions intact |
| `#6` | `2ed6f4b` | Success | Bonus 1: Published `2ed6f4b` and `latest` tags to Docker Hub |
| `#7` | `d3b1f0a` | Success | Bonus 2: Container `healthy` and HTTP `200` verified |

---

## Bonus Task 2: Health-Check Verification

To verify the deployed container's health status manually from the host:

```powershell
docker ps --filter "name=fa23-bse-039-portal"
docker inspect -f '{{.State.Health.Status}}' fa23-bse-039-portal
```

Expected output shows `STATUS` as `Up ... (healthy)` and `docker inspect` prints `healthy`.

---

## Security

- Passwords, Personal Access Tokens, and secrets must **never** be committed to Git or printed in console output.
- Docker Hub credentials are stored exclusively in Jenkins Credentials Store (`dockerhub-creds`).
- Local environment overrides (if any) belong in `.env`, which is excluded by `.gitignore`.

---

## Legacy Lab Midterm Components (Not Assessed in Lab Final)

The following midterm files remain in the repository for history but are not part of the Lab Final assessment:

- `.github/workflows/ci.yml` — GitHub Actions workflow using a Windows self-hosted runner (`self-hosted`, `Windows`, `X64`, `csc418`, started via `.\run.cmd`).
- `receiver/` — Local HTTP report receiver (`npm run receiver`, listening at `http://127.0.0.1:4000`, endpoints `/health` and `POST /reports`, writing `test-report.json`).

---

## Author

**Muhammad Atif Kamran**  
Registration No: **FA23-BSE-039**  
COMSATS University Islamabad, Attock Campus

