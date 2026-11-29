# FANTASTIC

An interactive 3D virtual laboratory for exploring the FANTASTIC indirect-geometry time-of-flight neutron spectrometer. The browser app combines a WebGL instrument model, neutron-path animations, nominal Q–energy planning, and a read-only browser for archived McStas runs.

![FANTASTIC virtual instrument](fantastic-app/docs/images/fantastic-instrument.png)

![Docker Compose container and application log](fantastic-app/docs/images/docker-compose-log.png)

## Run with Docker

Requirements: Docker Engine and the Docker Compose plugin.

From the repository root:

```sh
git clone https://github.com/kkaryos/FANTASTIC_icone.git
cd FANTASTIC_icone
docker compose up -d --build
docker compose ps
curl http://127.0.0.1:5173/api/health
```

Open [http://localhost:5173](http://localhost:5173). The Compose service is named `web`; it restarts unless stopped, has a health check, and publishes port 5173 on host loopback only.

### Container operations

Run these from the repository root:

```sh
docker compose restart web       # restart the existing container
docker compose up -d --build     # rebuild the image and start the app
docker compose logs -f web       # follow application logs
docker compose down              # stop and remove the app container
```

The image is built from [fantastic-app/Dockerfile](fantastic-app/Dockerfile) and the service configuration is in [compose.yaml](compose.yaml).

### Deploy for private remote access

The default port binding is loopback-only. To make the app available privately from a Tailscale network, install and connect Tailscale on the Docker host, then run:

```sh
sudo tailscale serve --bg http://127.0.0.1:5173
tailscale serve status
```

Use the HTTPS address reported by Tailscale Serve from an authorized device on the same tailnet. See [the deployment guide](fantastic-app/docs/tailscale-docker.md) for setup and troubleshooting.

## Run without Docker

Requires Node.js 20 or newer. No npm packages need to be installed:

```sh
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). To create a static browser build:

```sh
npm run build
```

The static build is written to `fantastic-app/dist/`. Static hosting includes the interactive app but does not provide the local archive API.

## What’s included

- **Explore instrument:** inspect the spectrometer geometry, animate representative neutron paths, and change instrument parameters and camera views.
- **Experiments:** discover and replay stored detector data when local McStas archives are mounted.
- **Plan Q–E:** explore nominal instrument coverage and channel kinematics.
- **From paper to instrument:** explore instrument-design chapters, reference figures, and a live time–distance model.
- **Read-only archive API:** scans approved data folders and serves run metadata and stored detector results; it does not execute simulations or modify source data.

See [fantastic-app/README.md](fantastic-app/README.md) for the scientific conventions, project details, and data formats.

## Optional local data

Archived runs and reduction datasets are not included in this repository. To make them available to the app, place them in the repository-level `solutions/`, `SQW/`, or `reduction_crystal/` folders. Docker mounts these directories read-only. The app opens normally without them; the archive workspaces will simply have no stored runs to display.

Reference figures are included under `fantastic-app/assets/paper/`. They are served as reference material and are not parsed as experimental data.

## Project layout

```text
compose.yaml                 Docker Compose deployment
fantastic-app/Dockerfile     Application container image
fantastic-app/src/           WebGL scene, physics, data and interface
fantastic-app/backend/       Read-only archive API
fantastic-app/assets/paper/  Manuscript reference figures
fantastic-app/docs/          Deployment and scientific documentation
fantastic-app/tests/         Node and browser checks
```
