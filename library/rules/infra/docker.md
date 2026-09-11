---
root: false
targets: ["*"]
description: "Docker and Compose conventions: small, reproducible, non-root images"
globs: ["**/Dockerfile*", "**/docker-compose*.yml", "**/compose*.yml", "**/.dockerignore"]
---
# Docker

- Pin base images to a specific tag (and digest for production). No `latest`.
- Multi-stage builds: build dependencies in one stage, copy only artefacts to a minimal runtime stage.
- Run as a non-root user. Set `WORKDIR`, explicit `EXPOSE`, and a `HEALTHCHECK` for services.
- Order layers for cache: dependency manifests and install first, source last. Maintain `.dockerignore`.
- No secrets in images or build args; inject at runtime via env or secret mounts.
- Compose files: named volumes for data, explicit networks, `depends_on` with healthchecks, environment from `.env` (never committed).
- Verify: `docker build` succeeds and the container starts and passes its healthcheck before claiming done.
