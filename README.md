# Formulix API 🏎️

## Summary

- [Project Setup](#project-setup)
- [Troubleshoot](#troubleshoot)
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
