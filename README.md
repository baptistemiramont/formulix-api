# Formula 1 🏎️

## Summary

- [Project Setup](#project-setup)
- Documents
  - [Entity Relationship Diagram](./documents/er.md)

## Project Setup

1. Duplicate the `.env.example` file and rename the copy to `.env`

2. Set the environment variables in the `.env` file

3. To avoid import issues and ensure a smooth development experience, install the dependencies locally by running:

```sh
npm install
```

4. Launch the Docker containers with the following command :

```sh
docker compose up --build -d
```

5. Run migrations

```sh
docker exec api npm run migrate
```

6. Seed database

```sh
docker exec api npm run seed
```
