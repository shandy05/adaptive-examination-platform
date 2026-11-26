
# ExamSphere — Adaptive Examination Platform

A full-stack examination and assessment platform built with
Java 21, Spring Boot, React, TypeScript, and PostgreSQL.

ExamSphere enables teachers to create examinations, configure
question difficulty, assign students, monitor examination
activity in real time, and analyze student performance.

Students can access assigned examinations, complete adaptive
or fixed assessments, and review their results.

## Technology Stack

### Backend

- Java 21
- Spring Boot 4
- Spring Security
- JWT Authentication
- Spring Data JPA
- Hibernate
- PostgreSQL 16
- Flyway Database Migrations
- Spring WebSocket / STOMP
- Maven
- JUnit 5

### Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- React Router
- Axios
- Lucide Icons
- STOMP.js

### DevOps

- Docker
- Docker Compose
- Nginx
- Git
- GitHub Actions

## Main Features

### Authentication and Authorization

- Student registration
- JWT-based authentication
- BCrypt password hashing
- Role-based authorization
- ADMIN, TEACHER, and STUDENT roles
- Protected frontend routes
- Disabled-account checks
- Authentication rate limiting

### Admin Portal

- Platform dashboard
- User management
- Examination management
- Platform statistics

### Teacher Portal

- Teacher dashboard
- Examination creation and editing
- Fixed and adaptive examination configuration
- Question bank management
- Question allocation by difficulty
- Examination scheduling
- Student examination assignments
- Real-time examination monitoring
- Student submission tracking
- Examination results
- Performance analytics

### Student Portal

- Student dashboard
- Assigned examinations
- Fixed and adaptive examination attempts
- Question navigation and answer submission
- Examination timer
- Attempt history
- Examination results
- Student profile

### Adaptive Examination Engine

ExamSphere supports adaptive question selection based on
student performance.

The adaptive engine works with three difficulty levels:

- EASY
- MEDIUM
- HARD

Question selection follows the configured examination rules
and adapts difficulty according to student responses.

### Real-Time Monitoring

ExamSphere uses Spring WebSocket and STOMP for examination
events and notifications.

Supported monitoring channels include:

- Examination lifecycle events
- Student submission notifications
- Student answer progress notifications

WebSocket connections require JWT authentication during
the STOMP CONNECT operation.

## System Architecture

```text
                    Browser
                       |
                       v
                 React Frontend
                       |
                       v
                  Nginx Server
                       |
              +--------+--------+
              |                 |
              v                 v
          REST APIs         WebSocket
              |                 |
              +--------+--------+
                       |
                       v
                Spring Boot API
                       |
           +-----------+-----------+
           |           |           |
           v           v           v
       Security    Exam Engine   Analytics
           |           |           |
           +-----------+-----------+
                       |
                       v
                    JPA
                       |
                       v
                 PostgreSQL
```

## Project Structure

```text
adaptive-examination-platform/
|
|-- backend/
|   |-- src/main/java/
|   |-- src/main/resources/
|   |-- src/test/
|   |-- Dockerfile
|   |-- pom.xml
|
|-- frontend/
|   |-- src/
|   |   |-- features/
|   |   |   |-- admin/
|   |   |   |-- auth/
|   |   |   |-- teacher/
|   |   |   |-- student/
|   |   |-- routes/
|   |   |-- services/
|   |   |-- types/
|   |   |-- utils/
|   |-- Dockerfile
|   |-- nginx.conf
|   |-- package.json
|
|-- .github/
|   |-- workflows/
|       |-- ci.yml
|
|-- docker-compose.yml
|-- README.md
```

## Prerequisites

Install the following tools:

- Java 21
- Node.js 22
- npm
- Docker Desktop
- Git

Maven can be run through the included Maven wrapper.

## Running with Docker

The Docker Compose configuration includes:

1. PostgreSQL
2. Spring Boot backend
3. React frontend served by Nginx

### Configure Environment Variables

Set the required environment variables in your Terminal:

```bash
export DB_PASSWORD="YOUR_EXISTING_DATABASE_PASSWORD"
export JWT_SECRET="YOUR_SECURE_JWT_SECRET"
```

Replace these placeholders with your actual local development values.

For a new development environment, generate a JWT secret using:

```bash
openssl rand -hex 48
```

Keep credentials outside Git.

If PostgreSQL already has a persistent database volume, use
the password configured when that database was initialized.

### Start the Application

From the project root:

```bash
docker compose up -d --build
```

Check container health:

```bash
docker compose ps
```

### Application URLs

| Service | Local Address |
|---|---|
| React frontend | http://localhost:8082 |
| Spring Boot backend | http://localhost:8081 |
| PostgreSQL | localhost:5432 |
| Backend health | http://localhost:8081/actuator/health |

The Docker services are bound to localhost for development.

### Verify Backend Health

```bash
curl http://localhost:8081/actuator/health
```

Expected application status:

```json
{
  "status": "UP"
}
```

Additional health groups may be included.

### Stop Containers

```bash
docker compose down
```

This preserves the named PostgreSQL data volume.

Do not use `docker compose down -v` unless you intentionally
want to delete the database volume.

## Running in Development Mode

### Start PostgreSQL

From the project root:

```bash
docker compose up -d postgres
```

### Start Spring Boot

```bash
cd backend

export DB_PASSWORD="YOUR_EXISTING_DATABASE_PASSWORD"
export JWT_SECRET="YOUR_SECURE_JWT_SECRET"

./mvnw spring-boot:run
```

The development backend runs at:

http://localhost:8080

### Start React

In another Terminal:

```bash
cd frontend

npm ci

export VITE_API_BASE_URL=http://localhost:8080/api

npm run dev -- --host localhost --port 5173 --strictPort
```

Open:

http://localhost:5173

## API Overview

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/auth/register | Register student |
| POST | /api/auth/login | Authenticate user |
| GET | /api/users/me | Current user |

### Examination Management

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/exams | Create examination |
| GET | /api/exams/my | Teacher examinations |
| PUT | /api/exams/{id} | Update examination |
| POST | /api/exams/{id}/schedule | Schedule examination |
| GET | /api/exams/{id}/question-rules | View question rules |
| POST | /api/exams/{id}/question-rules | Configure question rules |
| POST | /api/exams/{id}/assignments | Assign students |

Additional endpoints support questions, student attempts,
answer processing, examination results, and analytics.

Protected endpoints require a valid JWT access token.

## Database Management

ExamSphere uses PostgreSQL with Flyway migrations.

Production configuration uses:

```properties
spring.jpa.hibernate.ddl-auto=validate
spring.flyway.enabled=true
```

Flyway manages schema changes while Hibernate validates
the resulting database structure.

The Docker deployment uses a persistent named volume for
PostgreSQL data.

## Authentication Security

The backend includes:

- Stateless JWT authentication
- BCrypt password verification
- Role-based endpoint authorization
- Disabled-user checks
- REST CORS configuration
- WebSocket origin restrictions
- Authentication rate limiting

Current single-instance rate limits:

| Endpoint | Limit |
|---|---|
| Login | 5 attempts per email per 15 minutes |
| Registration | 5 requests per client IP per 15 minutes |

The rate limiter currently uses in-memory counters.

A distributed production deployment will require shared
rate-limit storage and additional anti-abuse controls.

## Testing

### Backend Tests

```bash
cd backend

./mvnw clean test
```

The backend test suite covers authentication, examinations,
question rules, attempts, adaptive selection, scheduling,
analytics, exception handling, and WebSocket security.

Last locally verified result:

```text
Tests run: 185
Failures: 0
Errors: 0
Skipped: 0

BUILD SUCCESS
```

### Frontend Checks

```bash
cd frontend

npm run lint
npm run build
```

The production frontend supports route-based lazy loading
to reduce the initial JavaScript bundle size.

## Continuous Integration

ExamSphere includes a GitHub Actions workflow:

`.github/workflows/ci.yml`

The workflow runs automatically on pushes and pull requests
targeting the `main` branch.

It checks:

- Java 21 compilation
- Spring Boot backend tests
- PostgreSQL integration
- Frontend ESLint
- TypeScript compilation
- Vite production build

GitHub Actions:

https://github.com/shandy05/adaptive-examination-platform/actions

## Deployment Notes

The Docker configuration is currently intended for local
integration and deployment testing.

Before public production deployment, additional work includes:

- HTTPS and TLS termination
- Production secrets management
- Database credential rotation
- Automated PostgreSQL backups
- Distributed rate limiting
- Production monitoring and alerting
- Consistent UTC timestamp handling
- Public deployment security review
- Full browser-based end-to-end testing

## Future Improvements

- Additional analytics and reporting
- Examination question import/export
- Pagination and performance optimization
- Distributed authentication rate limiting
- Automated end-to-end tests
- Cloud deployment

## Repository

GitHub:

https://github.com/shandy05/adaptive-examination-platform

## Project Status

ExamSphere is under active development.

The primary application modules, Docker deployment,
and automated CI checks have been implemented and tested
locally.

Public production deployment and final security hardening
remain in progress.
