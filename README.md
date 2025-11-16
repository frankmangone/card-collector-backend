# TCG Collections Backend

A NestJS backend for managing trading card game collections with support for multiple games (One Piece TCG, MTG, etc.), collaboration features, and public sharing.

## Tech Stack

- **Framework**: NestJS 11
- **Database**: PostgreSQL 16
- **ORM**: TypeORM
- **Authentication**: JWT (Passport)
- **Validation**: class-validator, class-transformer

## Project Setup

### Prerequisites

- Node.js 18+ and pnpm
- Docker and Docker Compose (for local development)

### Environment Configuration

1. Copy the example environment file:

```bash
cp .env.example .env
```

2. Update `.env` with your configuration (defaults are set up for local Docker development).

### Start PostgreSQL

Using Docker Compose:

```bash
docker-compose up -d
```

This will start a PostgreSQL instance with the following credentials:
- Host: `localhost`
- Port: `5432`
- Username: `postgres`
- Password: `postgres`
- Database: `tcg_collections`

To stop the database:

```bash
docker-compose down
```

### Install Dependencies

```bash
pnpm install
```

## Running the Application

### Development

```bash
pnpm run start:dev
```

The API will be available at `http://localhost:3000`.

### Production

```bash
pnpm run build
pnpm run start:prod
```

## Database Migrations

TypeORM migrations are stored in `src/migrations/`.

To run migrations:

```bash
pnpm run typeorm migration:run
```

To generate a migration after entity changes:

```bash
pnpm run typeorm migration:generate src/migrations/MigrationName
```

## API Endpoints

### Authentication

- `POST /auth/register` - Register a new user
- `POST /auth/login` - Login and get JWT token
- `POST /auth/logout` - Logout (invalidate token)

### Users

- `GET /users/me` - Get current user profile (requires auth)

### Cards

- `GET /cards/search?query=...&game=...` - Search cards by name or code

## Testing

```bash
# unit tests
pnpm run test

# e2e tests
pnpm run test:e2e

# test coverage
pnpm run test:cov
```

## Code Quality

```bash
# format code
pnpm run format

# lint code
pnpm run lint
```

## Project Structure

```
src/
├── auth/              # Authentication module
│   ├── decorators/
│   ├── dtos/
│   ├── guards/
│   ├── strategies/
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   └── auth.module.ts
├── users/             # Users module
│   ├── entities/
│   ├── users.controller.ts
│   ├── users.service.ts
│   └── users.module.ts
├── cards/             # Cards module
│   ├── entities/
│   ├── cards.controller.ts
│   ├── cards.service.ts
│   └── cards.module.ts
├── collections/       # Collections module (in progress)
├── config/            # Configuration files
├── migrations/        # TypeORM migrations
├── app.module.ts
└── main.ts
```

## Implementation Status

- [x] Phase 1: Core Infrastructure & Setup (Auth, Users, Database)
- [x] Phase 2: Card Data Model & Caching
- [ ] Phase 3: Collections & Sharing
- [ ] Phase 4: External Data Integration
- [ ] Phase 5: Testing & Validation
- [ ] Phase 6: Refinement & Documentation

See `PLAN.md` for detailed implementation roadmap.

## License

UNLICENSED
