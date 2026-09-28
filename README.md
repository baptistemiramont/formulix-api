# Formulix API 🏎️

## Summary

- [Project Setup](#project-setup)
- [Troubleshoot](#troubleshoot)
- [Driver figures refresh](#driver-figures-refresh)
- Documents
  - [Entity Relationship Diagram](./documents/er.md)

## Project Setup

1. Duplicate file and define environnement variables :

   ```sh
   cp .env.example .env
   ```

1. Set the environment variables in the `.env` file

1. Launch the Docker containers with the following command :

   ```sh
   npm run up.dev
   ```

1. Run database migrations :

   ```sh
   npm run migrate
   ```

1. Seed database :

   ```sh
   npm run seed
   ```

## Troubleshoot

- Unseed database

  ```sh
  npm run unseed
  ```

- Unmigrate database

  ```sh
  npm run unmigrate
  ```

- Down containers and remove volumes (data)

  ```sh
  npm run down
  ```

## Driver figures refresh

Podiums, GP starts and world titles are recomputed from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) race results and written to the database through `PUT /api/v1/admin/figures`, protected by the `REFRESH_TOKEN` bearer token. The `Driver figures refresh` workflow runs it every Monday, after each production deployment, and on demand.

- The `REFRESH_TOKEN` repository secret must be set: the deployment writes it into the server `.env` and the workflow sends it.
- nginx only lets requests from baptistemiramont.fr through, so the workflow reaches the API through an SSH tunnel to the server, with the `SERVER_IP` and `SERVER_SSH_KEY` secrets of the deployment.
- A driver is refreshed once `jolpicaId` is set in `data/drivers.json`.
- To run it by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-figures
  ```
