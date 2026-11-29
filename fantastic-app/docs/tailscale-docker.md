# Docker with Tailscale installed on the host

This setup runs only the FANTASTIC web application in Docker. Tailscale runs
as a normal system service on the host. Docker publishes the web port on
`127.0.0.1` only; Tailscale Serve proxies tailnet HTTPS requests to that local
port. No Docker Tailscale sidecar or public web port is used.

## Start the application

From the repository root:

```sh
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

Check the local application before configuring Serve:

```sh
curl http://127.0.0.1:5173/api/health
```

The web container listens on its internal interface, while Compose binds the
host side of port 5173 exclusively to `127.0.0.1`. The optional app-local archive
folder is mounted read-only. Reference figures are included in the application image.

## Publish privately through system Tailscale

Confirm the host's Tailscale daemon is connected:

```sh
tailscale status
```

Configure Serve on the host (not with `docker compose exec`):

```sh
sudo tailscale serve --bg http://127.0.0.1:5173
tailscale serve status
```

Open the `https://...ts.net` URL shown by the status command from a device
connected to the same tailnet and allowed by its access policy. HTTPS/MagicDNS
must be enabled for the tailnet. This does not make the website public.

## Operations

```sh
cd /path/to/SCHOOL
docker compose up -d --build    # rebuild and start after app changes
docker compose logs -f web      # follow app logs
docker compose down             # stop the app
```

To remove the Serve handler later:

```sh
sudo tailscale serve reset
```

## Security and troubleshooting

- There is no host `ports:` binding to `0.0.0.0` and no Docker Tailscale container.
- The host port is loopback-only. Tailnet access is provided by the system's
  Tailscale Serve proxy.
- `docker compose config --quiet` should complete without errors. If port 5173
  is already in use, stop the other service or change both the host port in
  `compose.yaml` and the URL passed to `tailscale serve`.
- If the local health check fails, inspect `docker compose logs --tail=100 web`
  and `docker compose ps` before troubleshooting Tailscale.
- If the HTTPS URL does not open, verify `tailscale status`, the Serve status,
  tailnet access policy, and that both devices are connected to the same
  tailnet.
