# FANTASTIC

An interactive 3D virtual laboratory for exploring the FANTASTIC indirect-geometry time-of-flight neutron spectrometer. The browser app combines a WebGL instrument model, neutron-path animations, nominal Q–energy planning, and a read-only browser for archived McStas runs.

![FANTASTIC virtual instrument](fantastic-app/docs/images/fantastic-instrument.png)

## Run with Docker

Requirements: Docker Engine and the Docker Compose plugin.

From the repository root:

```sh
git clone https://github.com/kkaryos/fantastic_app.git
cd fantastic_app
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

Example healthy container output:

```text
$ docker compose ps
SERVICE   STATUS                   PORTS
web       Up (healthy)             127.0.0.1:5173->5173/tcp

$ docker compose logs --no-color --tail=10 web
web-1  | FANTASTIC: http://0.0.0.0:5173
```

### Deploy for private remote access

The default port binding is loopback-only. To make the app available privately from a Tailscale network, install and connect Tailscale on the Docker host, then run:

```sh
sudo tailscale serve --bg http://127.0.0.1:5173
tailscale serve status
```

Use the HTTPS address reported by Tailscale Serve from an authorized device on the same tailnet. See [the deployment guide](fantastic-app/docs/tailscale-docker.md) for setup and troubleshooting.

## Run locally without Docker

Requires Node.js 20 or newer. From the repository root, start the app with:

```sh
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). Stop the server with `Ctrl+C`. No `npm install` step is needed. To create a static browser build:

```sh
npm run build
```

The static build is written to `fantastic-app/dist/`. Static hosting includes the interactive app but does not provide the local archive API.

## What’s included

- **Explore instrument:** inspect the spectrometer, animate example neutrons, change wavelengths, channel and camera view, and read why a neutron is lost. The Help link opens a student guide (`fantastic-app/help.html`).
- **Experiments:** discover and replay stored detector data when local McStas archives are mounted.
- **How it works:** six short steps and an interactive distance–time diagram that explain the method to students.
- **Plan Q–E:** explore nominal instrument coverage and channel kinematics.
- **From paper to instrument:** explore instrument-design chapters, reference figures, and a live time–distance model.
- **Read-only archive API:** scans approved data folders and serves run metadata and stored detector results; it does not execute simulations or modify source data.

See [fantastic-app/README.md](fantastic-app/README.md) for the scientific conventions, project details, and data formats.

## Optional archive data

Archive data is not required to run the app and is not included in this repository. To browse your own archived McStas runs, place them under `fantastic-app/data/`. Docker mounts this single app-local folder read-only. Without archive files, the archive workspaces open with no stored runs.

Reference figures are included under `fantastic-app/assets/paper/`. They are served as reference material and are not parsed as experimental data.

## Project layout

```text
compose.yaml                 Docker Compose deployment
fantastic-app/Dockerfile     Application container image
fantastic-app/src/           WebGL scene, physics, data and interface
fantastic-app/backend/       Read-only archive API
fantastic-app/data/          Optional local archive data
fantastic-app/assets/paper/  Manuscript reference figures
fantastic-app/docs/          Deployment and scientific documentation
fantastic-app/tests/         Node and browser checks
```

## Preview a new version beside the live one

`compose.preview.yaml` is a standalone file with its own project name, image tag and port (`127.0.0.1:5174`). It reads the archive folder of the main checkout; set `FANTASTIC_DATA_DIR` if that is elsewhere.

```sh
docker compose -f compose.preview.yaml up -d --build
docker compose -f compose.preview.yaml down
```

## License

No reuse license is included yet. Contact the repository owner before reusing or redistributing the code or bundled reference figures.
