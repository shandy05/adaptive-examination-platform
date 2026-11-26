
# ExamSphere — REST API Documentation

## Overview

ExamSphere provides REST APIs for authentication, user
management, examinations, question banks, student
assignments, examination attempts, results, and analytics.

The backend is implemented using Java 21, Spring Boot 4,
Spring Security, JWT, Spring Data JPA, and PostgreSQL.

**API version:** Current development API

**API prefix:** `/api`

**Content type:** `application/json`

## 1. Base URLs

| Environment | Base URL |
|---|---|
| Local Spring Boot development | http://localhost:8080/api |
| Dockerized backend (direct) | http://localhost:8081/api |
| Dockerized frontend (Nginx proxy) | http://localhost:8082/api |

The Docker frontend uses Nginx to forward `/api/*`
requests to Spring Boot.

For normal Docker testing, use the Nginx address on port 8082.

The current Docker configuration is intended for local
development and integration testing.

## 2. Authentication

ExamSphere uses JSON Web Tokens (JWT).

Public authentication endpoints do not require a token.

Protected endpoints require an HTTP Authorization header:

```http
Authorization: Bearer <access-token>
```

The token is generated after successful login.

The JWT authentication filter validates the token,
loads the corresponding user from PostgreSQL, checks
whether the account is enabled, and establishes the
user's security context.

### User Roles

ExamSphere supports three roles:

| Role | Primary purpose |
|---|---|
| ADMIN | Platform administration |
| TEACHER | Examination and question management |
| STUDENT | Examination participation and results |

Access is enforced using Spring Security and
application-level authorization checks.

Specific permissions and examination ownership rules
are defined in the backend controllers and services.

## 3. Authentication Endpoints

Base path: `/api/auth`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a Student account |
| POST | `/api/auth/login` | Authenticate and obtain a JWT |

### POST /api/auth/register

Creates a new Student account.

Example request:

```json
{
  "fullName": "Test Student",
  "email": "test.student@example.com",
  "password": "ExamplePassword123!"
}
```

Successful response:

- HTTP 201 Created
- Registration details returned using `AuthResponse`
- New accounts are assigned the STUDENT role

Registration rejects invalid input and duplicate email
addresses.

The registration API is subject to rate limiting.

### POST /api/auth/login

Authenticates an existing enabled account.

Example request:

```json
{
  "email": "test.student@example.com",
  "password": "ExamplePassword123!"
}
```

Successful response:

- HTTP 200 OK
- User identity information
- User role
- JWT access token
- Bearer token type
- Token expiry information

Response DTO:

`LoginResponse`

Invalid credentials or disabled accounts result in
HTTP 401 Unauthorized.

### Authentication Rate Limiting

The current single-instance rate limiter enforces:

| Endpoint | Limit | Window |
|---|---|---|
| Login | 5 attempts per email | 15 minutes |
| Registration | 5 requests per client IP | 15 minutes |

A successful login resets the login counter.

Exceeding the limit returns HTTP 429 Too Many Requests.

The current limiter uses in-memory counters. It is
designed for the present single-backend deployment.

## 4. User Management

Base path: `/api/users`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/users/me` | Retrieve current authenticated user |
| GET | `/api/users/students` | Retrieve student accounts |
| GET | `/api/users` | Retrieve user management records |

### GET /api/users/me

Requires an authenticated user.

Returns information about the current account,
including identity and role information.

### GET /api/users/students

Retrieves student account information for supported
teacher or administrative workflows.

Exact authorization rules are defined in `UserController`
and its associated services.

### GET /api/users

Retrieves user information used for platform management.

Response DTO:

`UserManagementResponse`

## 5. Question Bank

Base path: `/api/questions`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/questions` | Create a question |
| GET | `/api/questions` | List questions |
| GET | `/api/questions/search` | Search questions |
| GET | `/api/questions/{id}` | Retrieve a question |
| PUT | `/api/questions/{id}` | Update a question |
| DELETE | `/api/questions/{id}` | Delete a question |
| GET | `/api/questions/student` | Retrieve student-accessible questions |

### Question Difficulty

Supported difficulty levels:

- EASY
- MEDIUM
- HARD

The current question model includes MCQ support.

Questions can be associated with subjects and topics.

Only eligible active questions are selected for
examination attempts.

### Question DTOs

Request:

`QuestionRequest`

Responses:

- `QuestionResponse`
- `StudentQuestionResponse`

Exact question fields, option structure, validation
rules, and supported search parameters are defined in
the corresponding Java DTO and controller classes.

### Question Deletion

The DELETE endpoint is implemented by the question
service. Consult the service implementation for its
precise deletion behavior and restrictions.

## 6. Examination Management

Base path: `/api/exams`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/exams` | Create an examination |
| PUT | `/api/exams/{examId}` | Update an examination |
| POST | `/api/exams/{examId}/schedule` | Schedule an examination |
| GET | `/api/exams/my` | List teacher-created examinations |
| GET | `/api/exams` | Retrieve examinations |

### Examination Properties

Examination requests include:

- Title
- Description
- Subject
- Duration
- Total marks
- Start time
- End time
- Question selection mode
- Adaptive question count, when applicable

Request DTO:

`ExamRequest`

Response DTO:

`ExamResponse`

### Example Examination Request

```json
{
  "title": "Java Programming Assessment",
  "description": "Java fundamentals test",
  "subject": "Java Programming",
  "durationMinutes": 30,
  "totalMarks": 9,
  "startTime": "2027-02-10T10:00:00",
  "endTime": "2027-02-10T11:00:00",
  "selectionMode": "FIXED",
  "adaptiveQuestionCount": null
}
```

This is an illustrative request. Actual validation
must be checked against `ExamRequest` and `ExamService`.

### Question Selection Modes

Supported modes:

| Mode | Description |
|---|---|
| FIXED | Questions selected from configured rules |
| ADAPTIVE | Question difficulty adjusts during an attempt |

### Examination Statuses

The application uses the following statuses:

- DRAFT
- SCHEDULED
- LIVE
- COMPLETED
- CANCELLED

The lifecycle scheduler transitions examinations
according to their configured times.

### Scheduling

Endpoint:

`POST /api/exams/{examId}/schedule`

Scheduling is subject to backend validation, which may
include examination ownership, timing, question
availability, and configured question rules.

A successfully scheduled examination moves from
DRAFT to SCHEDULED.

## 7. Examination Question Rules

Base path:

`/api/exams/{examId}/question-rules`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/exams/{examId}/question-rules` | Save question allocation |
| GET | `/api/exams/{examId}/question-rules` | Retrieve question allocation |

### Example Question Allocation

```json
[
  {
    "difficulty": "EASY",
    "questionCount": 1
  },
  {
    "difficulty": "MEDIUM",
    "questionCount": 1
  },
  {
    "difficulty": "HARD",
    "questionCount": 1
  }
]
```

Request DTO:

`ExamQuestionRuleRequest`

Response DTO:

`ExamQuestionRuleResponse`

The question-rule service validates allocations
against the examination and available question bank.

Only active questions matching the relevant subject
and difficulty are eligible.

## 8. Student Assignments

Examination assignments determine which students
can participate in particular examinations.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/exams/{examId}/assignments` | Assign students |
| GET | `/api/exams/{examId}/assignments` | List examination assignments |
| GET | `/api/student/assignments` | List student's assignments |
| DELETE | `/api/exams/{examId}/assignments/{assignmentId}` | Revoke assignment |

Request DTO:

`ExamAssignmentRequest`

Response DTO:

`ExamAssignmentResponse`

The backend verifies assignment validity before
allowing a Student to begin an examination.

Duplicate and unauthorized assignment operations
may be rejected.

## 9. Student Examination Attempts

Base path: `/api/student`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/student/exams/{examId}/attempts` | Start an examination attempt |
| GET | `/api/student/attempts` | List student attempts |
| GET | `/api/student/attempts/{attemptId}` | Retrieve an attempt |
| POST | `/api/student/attempts/{attemptId}/answers` | Save an answer |
| POST | `/api/student/attempts/{attemptId}/next-question` | Get the next question |
| POST | `/api/student/attempts/{attemptId}/submit` | Submit an attempt |
| GET | `/api/student/attempts/{attemptId}/result` | Retrieve attempt result |
| GET | `/api/student/results` | List student results |

### Starting an Attempt

Endpoint:

`POST /api/student/exams/{examId}/attempts`

The backend verifies that:

- The examination is LIVE
- The current time is inside the examination window
- The Student has a valid active assignment
- The Student is eligible to start or resume the attempt

Invalid conditions cause the backend to reject
the operation.

### Answer Submission

Endpoint:

`POST /api/student/attempts/{attemptId}/answers`

Request DTO:

`SubmitAnswerRequest`

Response DTO:

`SubmitAnswerResponse`

The answer service validates the attempt and
question state before saving responses.

### Next Question

Endpoint:

`POST /api/student/attempts/{attemptId}/next-question`

For adaptive examinations, the question selection
engine considers previous student responses and the
configured difficulty-selection rules.

### Submit Attempt

Endpoint:

`POST /api/student/attempts/{attemptId}/submit`

The application evaluates the attempt, calculates
the score, stores the result, and publishes relevant
submission notifications.

### Student Attempt DTOs

The implementation includes:

- `AttemptQuestionResponse`
- `AttemptResponse`
- `AttemptResultResponse`
- `StudentAttemptSummaryResponse`
- `SubmitAnswerRequest`
- `SubmitAnswerResponse`

See the DTO definitions for exact JSON properties
and nullable fields.

## 10. Examination Analytics

Base path: `/api/analytics`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/analytics/exams/{examId}/overview` | Examination overview |
| GET | `/api/analytics/exams/{examId}/students` | Student performance |
| GET | `/api/analytics/exams/{examId}/questions` | Question accuracy |
| GET | `/api/analytics/exams/{examId}/difficulty` | Difficulty performance |

### Overview

Response DTO:

`ExamAnalyticsResponse`

Provides examination-level performance statistics.

### Student Performance

Response DTO:

`StudentPerformanceResponse`

Provides student-level examination performance data.

### Question Accuracy

Response DTO:

`QuestionAccuracyResponse`

Provides accuracy information for examination questions.

### Difficulty Performance

Response DTO:

`DifficultyPerformanceResponse`

Provides performance metrics grouped by difficulty.

Access is subject to examination ownership and
role-based authorization rules.

## 11. Admin Dashboard

Base path: `/api/admin/dashboard`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/dashboard/stats` | Platform statistics |

Response DTO:

`DashboardStatsResponse`

Example response structure:

```json
{
  "totalUsers": 9,
  "totalExams": 5,
  "totalStudents": 4,
  "activeExams": 0
}
```

These numbers are illustrative, not current
production statistics.

The endpoint is intended for administrative use.

## 12. WebSocket API

ExamSphere provides real-time notifications using
STOMP over WebSocket.

### WebSocket Endpoint

Development backend:

```text
ws://localhost:8080/ws
```

Docker frontend:

```text
ws://localhost:8082/ws
```

### Authentication

The STOMP CONNECT frame contains:

```text
Authorization: Bearer <access-token>
```

The backend validates the JWT during STOMP CONNECT
using its WebSocket authentication interceptor.

### Subscription Destinations

| Destination | Purpose |
|---|---|
| `/topic/exams/{examId}` | Examination lifecycle notifications |
| `/topic/exams/{examId}/submissions` | Student submission notifications |
| `/topic/exams/{examId}/progress` | Student progress updates |
| `/user/queue/notifications` | User-specific notifications |

Subscription authorization depends on the authenticated
user and the examination's access rules.

### Notification DTOs

- `ExamNotification`
- `ExamSubmissionNotification`
- `ExamProgressNotification`

The backend publishes relevant examination events
through its real-time notification services.

## 13. API Error Responses

REST endpoints return standard HTTP status codes.

| HTTP status | Meaning |
|---|---|
| 200 | Request succeeded |
| 201 | Resource created |
| 400 | Invalid request or business rule violation |
| 401 | Missing or invalid authentication |
| 403 | Insufficient permissions |
| 404 | Requested resource not found |
| 409 | Conflicting operation, where implemented |
| 429 | Rate limit exceeded |
| 500 | Unexpected server error |

### Example Error

```json
{
  "error": "400 BAD_REQUEST",
  "message": "Examination is outside its scheduled time"
}
```

Validation errors may use the following structure:

```json
{
  "error": "Bad Request",
  "message": "Request validation failed"
}
```

Error response details are implemented in
`GlobalExceptionHandler`.

## 14. Backend Health

The Spring Boot Actuator health endpoint is:

```http
GET /actuator/health
```

Example local Docker request:

```bash
curl http://localhost:8081/actuator/health
```

A healthy application returns HTTP 200 and
an application status of `UP`.

## 15. Example API Testing

### Check Authentication Enforcement

```bash
curl -i \
  http://localhost:8082/api/users/me
```

Without a JWT, the expected status is HTTP 401.

### Test Login Validation

```bash
curl -i \
  -X POST \
  http://localhost:8082/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "nonexistent@example.com",
    "password": "invalid-password"
  }'
```

This request should be rejected.

### Access a Protected Endpoint

After authenticating and obtaining a valid JWT:

```bash
curl -i \
  http://localhost:8082/api/users/me \
  -H "Authorization: Bearer $JWT_TOKEN"
```

The shell variable `JWT_TOKEN` must contain a
valid access token.

Do not commit tokens, passwords, or other secrets.

## 16. API Implementation Reference

This document lists the REST mappings currently
implemented by the following controllers:

1. `AdminDashboardController`
2. `AnalyticsController`
3. `AuthController`
4. `ExamAssignmentController`
5. `ExamAttemptController`
6. `ExamController`
7. `ExamQuestionRuleController`
8. `QuestionController`
9. `UserController`

Total documented REST mappings: 36.

Controller mappings were identified from the backend
source code.

For precise request schemas, response field definitions,
query parameters, and method-level authorization,
consult the controller methods, DTO declarations,
services, and security configuration.

This document is a human-readable API overview.
It is not a generated OpenAPI contract.

## 17. Future API Improvements

Planned enhancements include:

- OpenAPI/Swagger documentation
- Request and response schema examples for every endpoint
- Automated API contract testing
- Pagination for large collections
- Additional analytics endpoints
- Centralized API versioning
- Distributed rate limiting
- Production monitoring and tracing

## Project Repository

https://github.com/shandy05/adaptive-examination-platform
