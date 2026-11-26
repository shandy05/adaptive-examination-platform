
# ExamSphere — System Architecture

## Overview

ExamSphere is a full-stack adaptive examination platform.

It follows a client-server architecture with role-based
authentication, REST APIs, real-time WebSocket communication,
and PostgreSQL persistence.

## System Architecture Diagram

```mermaid
flowchart TD
    User["Admin / Teacher / Student"]

    subgraph Frontend["Frontend — React + TypeScript"]
        UI["Role-Based Portals"]
        Router["React Router"]
        API["Axios API Client"]
        STOMP["STOMP WebSocket Client"]
    end

    subgraph Proxy["Web Server"]
        Nginx["Nginx Reverse Proxy"]
    end

    subgraph Backend["Backend — Java 21 + Spring Boot"]
        Security["Spring Security + JWT"]
        Controllers["REST Controllers"]
        Services["Business Services"]
        Adaptive["Adaptive Question Engine"]
        Analytics["Analytics Services"]
        Scheduler["Exam Lifecycle Schedulers"]
        WebSocket["WebSocket / STOMP Broker"]
        JPA["Spring Data JPA"]
        Flyway["Flyway Migrations"]
    end

    Database[("PostgreSQL 16")]

    User --> UI
    UI --> Router
    Router --> API
    Router --> STOMP

    API --> Nginx
    STOMP --> Nginx

    Nginx --> Security
    Nginx --> WebSocket

    Security --> Controllers
    Controllers --> Services

    Services --> Adaptive
    Services --> Analytics
    Services --> JPA

    Adaptive --> JPA
    Analytics --> JPA
    Scheduler --> JPA
    Scheduler --> WebSocket

    JPA --> Database
    Flyway --> Database
```

## Authentication

ExamSphere uses stateless JWT authentication.

1. Users submit their credentials through the React login page.
2. The backend validates credentials against PostgreSQL using BCrypt.
3. Successful authentication returns a signed JWT.
4. The frontend sends the JWT in the Authorization header.
5. Spring Security validates the token and enforces role permissions.

The supported user roles are ADMIN, TEACHER, and STUDENT.

## Examination Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SCHEDULED: Schedule
    SCHEDULED --> LIVE: Start time reached
    LIVE --> COMPLETED: End time reached
    SCHEDULED --> CANCELLED: Cancellation
```

Examination lifecycle transitions are managed through
application services and scheduled backend processes.

## Examination Attempt Flow

```mermaid
flowchart TD
    A["Student opens assigned examination"]
    B{"Exam LIVE and within time window?"}
    C["Reject attempt"]
    D["Validate active assignment"]
    E["Start or resume attempt"]
    F["Select question"]
    G["Student submits answer"]
    H["Save answer and update progress"]
    I{"More questions?"}
    J["Submit attempt"]
    K["Calculate result"]
    L["Store results and notify teacher"]

    A --> B
    B -->|No| C
    B -->|Yes| D
    D --> E
    E --> F
    F --> G
    G --> H
    H --> I
    I -->|Yes| F
    I -->|No| J
    J --> K
    K --> L
```

The question selection engine supports FIXED and ADAPTIVE
examinations.

## Real-Time Communication

ExamSphere uses STOMP over WebSocket.

WebSocket endpoint:

`/ws`

Examination topics:

- `/topic/exams/{examId}`
- `/topic/exams/{examId}/submissions`
- `/topic/exams/{examId}/progress`

WebSocket authentication is enforced during STOMP CONNECT.

Topic subscriptions are authorized by the backend.

## Database

PostgreSQL stores users, questions, examinations,
assignments, attempts, answers, and related records.

Flyway manages schema migrations.

The production Spring Boot profile uses Hibernate
schema validation rather than automatic schema updates.

## Local Docker Deployment

| Service | Host Port | Container Port |
|---|---|---|
| React + Nginx | 8082 | 80 |
| Spring Boot | 8081 | 8080 |
| PostgreSQL | 5432 | 5432 |

Containers communicate through the Docker Compose network.

Local host ports are bound to 127.0.0.1.

## Testing and CI

GitHub Actions runs:

- Java 21 backend compilation and tests
- PostgreSQL-backed application tests
- ESLint validation
- TypeScript compilation
- Vite production build

The local backend suite most recently passed 185 tests.

## Deployment Limitations

This architecture is currently verified for local Docker
development and integration testing.

Further production work includes HTTPS, secure secret
storage, consistent UTC timestamp handling, database
backups, distributed rate limiting, and monitoring.
