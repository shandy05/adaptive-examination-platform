
# ExamSphere — Adaptive Examination Platform

A full-stack examination and assessment platform built with
Java 21, Spring Boot, React, TypeScript, and PostgreSQL.

ExamSphere enables teachers to create examinations, configure
question difficulty, assign students, monitor examination
activity in real time, and analyze student performance.

Students can access assigned examinations, complete adaptive
or fixed assessments, and review their results.

**Current release:** The application has been validated in a **local Docker Compose**
environment. Public hosting is not part of this release; additional hardening
is required before exposing the system to the internet.

## Technology Stack

### Backend

- Java 21
- Spring Boot 4.1.x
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
- Disabled-account checks and JWT revocation after account changes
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

WebSocket connections require JWT authentication during the STOMP `CONNECT`
operation. Subscription and message authorization enforce role and exam access:
admins can access existing examinations; teachers can access exams they own;
students need active assignments and cannot subscribe to sensitive progress or
submission broadcasts.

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
|-- compose.local-origins.yml
|-- README.md
```

## Prerequisites

Install the following tools:

- Java 21
- Node.js 22
- npm
- Docker Desktop
- Git

Maven can be run through the included Maven wrapper (`backend/mvnw`), so a
separate system-wide Maven installation is not required.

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

### Start the Application (Local Docker)

For the verified local configuration, use **both** the base Compose file and
the local-origin override. The override allows the local frontend origin for
REST CORS and WebSocket connections.

From the project root:

```bash
docker compose -f docker-compose.yml -f compose.local-origins.yml up -d --build
```

The environment variables above must be available to Docker Compose (for
example, exported in the Terminal or provided in a local, Git-ignored `.env`
file). Do not commit credentials.

Check container health:

```bash
docker compose -f docker-compose.yml -f compose.local-origins.yml ps
```

### Application URLs

| Service | Local Address |
|---|---|
| React frontend | http://127.0.0.1:8082 |
| Spring Boot backend | http://127.0.0.1:8081 |
| PostgreSQL | 127.0.0.1:5432 |
| Backend health | http://127.0.0.1:8081/actuator/health |

The Docker services are bound to localhost for development.

### Verify Backend Health

```bash
curl http://127.0.0.1:8081/actuator/health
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
docker compose -f docker-compose.yml -f compose.local-origins.yml down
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
- Disabled-user checks and token-version invalidation on role/status changes
- Exam ownership and active-assignment authorization
- REST CORS configuration
- WebSocket origin restrictions and STOMP `CONNECT` / `SUBSCRIBE` / `SEND` checks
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

Last locally verified result (28 November 2026):

```text
Tests run: 263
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

The production frontend supports route-based lazy loading to reduce the
initial JavaScript bundle size. The latest locally verified Vite build
transformed **2,251 modules** successfully.

### Manual Regression and Security Checks

The local Docker application was also checked through the browser and API:

- Admin, Teacher, and Student dashboard regression checks completed without
  reported new console errors.
- Fixed-mode exam creation, assignment, submission, results, and expiry checked.
- Duplicate submission blocked; submitted answers remained unchanged after an
  attempted API modification.
- Cross-student attempt access and unauthenticated attempt access rejected.
- Unassigned students blocked from starting exams; no unauthorized attempt
  record created.
- Assigned student blocked from starting a completed examination; no attempt
  record created.
- Revoked JWT remained invalid after an account was re-enabled; fresh login
  produced a usable token.
- Anonymous STOMP connection and student subscription to a teacher-only
  monitoring topic rejected.
- Teacher dashboard displayed a real-time submission notification.

These are manual verification results, not a substitute for automated browser
end-to-end tests or an external security assessment.

## Continuous Integration

ExamSphere includes a GitHub Actions workflow:

`.github/workflows/ci.yml`

The workflow is configured for pushes and pull requests targeting `main`.
Check the repository's Actions page for the current hosted run status.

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

The core Admin, Teacher, and Student application modules are implemented.
The backend (263 passing tests), frontend production build, local three-service
Docker deployment, and major manual security workflows have been verified.

Remaining portfolio-release tasks include documentation screenshots and a final
Git review. Public production hosting, TLS, operational monitoring, backup
strategy, and additional hardening are future work.

## Application Screenshots

### Student Dashboard

![ExamSphere Student Dashboard](docs/screenshots/student-dashboard.png)

### Teacher Dashboard

![ExamSphere Teacher Dashboard](docs/screenshots/teacher-dashboard.png)

### Admin Dashboard

![ExamSphere Admin Dashboard](docs/screenshots/admin-dashboard.png)


### Real-Time Examination Monitoring

![ExamSphere WebSocket Live Monitoring](docs/screenshots/live-monitoring.png)
