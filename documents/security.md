# Security

[Back to Home](../README.md)

What guards the API, layer by layer, and what each layer is worth:

- **API key**: the app sends it with each request, so it ships in the app's public bundle. It is no secret: it only tells the app's requests from casual ones.
- **nginx filter**: `site.nginx` turns down requests without a referer or with a command-line user agent, while a referer from any other site goes through. The client sets both headers: this discourages naive scraping and guards nothing.
- **Rate limit**: 200 requests per 15 minutes for each visitor, told apart by the address nginx appends to `X-Forwarded-For`; images do not count. This is what bounds a client's load. It applies unless `NODE_ENV` is `development`, as does the CORS policy that only lets `https://formulix.baptistemiramont.fr` read the answers.
- **Refreshes**: the admin routes answer only the `REFRESH_TOKEN` bearer token, compared in constant time, and nginx does not serve them: the workflow reaches them through an SSH tunnel.
- **Health**: `GET /api/v1/health` answers without the key, for the container's healthcheck. It runs a single `SELECT 1` and tells only whether the database was reached, lighter than any route the public key opens.
- **Reminders**: the API only sends to the push services it knows, so a subscription cannot make it call any other host.
- **Errors**: a server failure answers `Internal Server Error`, its details stay in the logs.
- **Headers**: helmet sets the security headers; `Cross-Origin-Resource-Policy: same-site` lets the app show the images.
- **Containers**: the API only listens on the server's loopback, behind nginx, and MySQL publishes no port at all. The API runs as the image's unprivileged `node` user, over its code mounted read-only, with an empty file in place of the project's `.env`.
- **Database**: the API connects as `formulix_app`, who may only read and write the rows of its database, never alter or drop a table. The migrations and seeds run under the database's owner in a one-off container, and the root password never leaves the database container ([ADR 0003](adr/0003-database-reached-with-least-privilege.md)). Both the API's and the migrations' connections carry no TLS and never leave the formulix network, MySQL publishing no port: mysql2 fetches MySQL's public key there to send the password, and only a container already on that network could substitute it. A pinned key or TLS would guard against that container alone, at the cost of a key or certificates to hand out and renew. The API's one raw query binds its values, and the seeders' only read whole tables: no value is ever spliced into SQL.
- **Delivery**: lint, tests and an audit of the production dependencies run on each pull request and before each deployment. The audit fails from a moderate vulnerability up. The workflows get a read-only token, save the two jobs that push refreshed snapshots, which may write to the repository, and use actions pinned to a commit, which Dependabot keeps up to date. `.git` and the development dependencies stay off the server.
- **Server identity**: the workflows check the server's host key against the `SERVER_HOST_KEY` repository secret, the line `cat /etc/ssh/ssh_host_ed25519_key.pub` prints on the server. Without it, they trust the key the server presents and warn about it.
