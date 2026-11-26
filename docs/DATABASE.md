
# ExamSphere — Database Architecture

## 1. Overview

ExamSphere uses PostgreSQL 16 as its relational
database, with Spring Data JPA and Hibernate for
persistence and Flyway for schema migrations.

The database supports:

- User authentication and authorization
- Examination management and scheduling
- Question banks and multiple-choice options
- Fixed and adaptive question allocation
- Student examination assignments
- Examination attempts and answer tracking
- Student results and performance analytics

## 2. Database Summary

The inspected application schema contains:

| Metric | Value |
|---|---|
| Database | exam_platform |
| Database engine | PostgreSQL 16 |
| Application tables | 8 |
| Application columns | 60 |
| Foreign-key constraints | 12 |
| Persistence | Spring Data JPA / Hibernate |
| Migrations | Flyway |

The Flyway metadata table,
`flyway_schema_history`, is separate from the
eight application tables.

## 3. Entity-Relationship Diagram

The following diagram represents the foreign-key
relationships verified against the PostgreSQL schema.

```mermaid
erDiagram
    USERS {
        bigint id
        varchar full_name
        varchar email
        varchar password
        varchar role
        boolean enabled
        timestamp created_at
    }

    QUESTIONS {
        bigint id
        text question_text
        varchar subject
        varchar topic
        varchar difficulty
        varchar type
        double marks
        boolean active
        bigint created_by FK
    }

    QUESTION_OPTIONS {
        bigint id
        text option_text
        boolean correct
        bigint question_id FK
    }

    EXAMS {
        bigint id
        varchar title
        varchar subject
        varchar status
        varchar selection_mode
        integer adaptive_question_count
        integer duration_minutes
        double total_marks
        timestamp start_time
        timestamp end_time
        bigint created_by FK
    }

    EXAM_QUESTION_RULES {
        bigint id
        varchar difficulty
        integer question_count
        timestamp created_at
        bigint exam_id FK
    }

    EXAM_ASSIGNMENTS {
        bigint id
        boolean active
        timestamp assigned_at
        bigint exam_id FK
        bigint student_id FK
        bigint assigned_by_id FK
    }

    EXAM_ATTEMPTS {
        bigint id
        varchar status
        double score
        timestamp started_at
        timestamp deadline_at
        timestamp submitted_at
        bigint exam_id FK
        bigint student_id FK
    }

    EXAM_ATTEMPT_QUESTIONS {
        bigint id
        integer question_order
        bigint attempt_id FK
        bigint question_id FK
        bigint selected_option_id FK
    }

    USERS ||--o{ QUESTIONS : creates
    USERS ||--o{ EXAMS : creates
    USERS ||--o{ EXAM_ASSIGNMENTS : assigned_to
    USERS ||--o{ EXAM_ASSIGNMENTS : assigned_by
    USERS ||--o{ EXAM_ATTEMPTS : takes

    QUESTIONS ||--o{ QUESTION_OPTIONS : contains
    EXAMS ||--o{ EXAM_QUESTION_RULES : configures
    EXAMS ||--o{ EXAM_ASSIGNMENTS : includes
    EXAMS ||--o{ EXAM_ATTEMPTS : receives

    EXAM_ATTEMPTS ||--o{ EXAM_ATTEMPT_QUESTIONS : contains
    QUESTIONS ||--o{ EXAM_ATTEMPT_QUESTIONS : appears_in
    QUESTION_OPTIONS |o--o{ EXAM_ATTEMPT_QUESTIONS : selected_as
```

For readability, the diagram shows the principal
columns and all verified foreign keys. The detailed
column inventory appears below.

All eight application tables contain an `id`
identifier column. The primary-key, unique-index,
and check-constraint definitions should be verified
separately before documenting them as enforced
database constraints.

## 4. Table Definitions

### 4.1 users

Stores registered platform accounts.

| Column | PostgreSQL type | Nullable |
|---|---|---|
| id | bigint | No |
| created_at | timestamp | No |
| email | varchar | No |
| enabled | boolean | No |
| full_name | varchar | No |
| password | varchar | No |
| role | varchar | No |

The application supports ADMIN, TEACHER, and
STUDENT roles.

Passwords are stored as password hashes, not
plaintext credentials.

Relationships:

- Users create questions
- Users create examinations
- Students receive examination assignments
- Users issue examination assignments
- Students participate in examination attempts

### 4.2 questions

Stores questions in the examination question bank.

| Column | PostgreSQL type | Nullable |
|---|---|---|
| id | bigint | No |
| active | boolean | No |
| created_at | timestamp | No |
| difficulty | varchar | No |
| marks | double precision | No |
| question_text | text | No |
| subject | varchar | No |
| topic | varchar | No |
| type | varchar | No |
| updated_at | timestamp | Yes |
| created_by | bigint | No |

Foreign key:

`created_by` references `users(id)`.

The application currently supports MCQ questions
with EASY, MEDIUM, and HARD difficulty levels.

### 4.3 question_options

Stores the answer choices belonging to questions.

| Column | PostgreSQL type | Nullable |
|---|---|---|
| id | bigint | No |
| correct | boolean | No |
| option_text | text | No |
| question_id | bigint | No |

Foreign key:

`question_id` references `questions(id)`.

The `correct` flag identifies whether an option
is marked as a correct answer.

### 4.4 exams

Stores examination configuration and scheduling
information.

| Column | PostgreSQL type | Nullable |
|---|---|---|
| id | bigint | No |
| created_at | timestamp | No |
| description | text | Yes |
| duration_minutes | integer | No |
| end_time | timestamp | No |
| start_time | timestamp | No |
| status | varchar | No |
| subject | varchar | No |
| title | varchar | No |
| total_marks | double precision | No |
| updated_at | timestamp | Yes |
| created_by | bigint | No |
| adaptive_question_count | integer | Yes |
| selection_mode | varchar | No |

Foreign key:

`created_by` references `users(id)`.

Examination states include:

- DRAFT
- SCHEDULED
- LIVE
- COMPLETED
- CANCELLED

Question selection modes include FIXED and ADAPTIVE.

### 4.5 exam_question_rules

Defines difficulty-based question allocation
for examinations.

| Column | PostgreSQL type | Nullable |
|---|---|---|
| id | bigint | No |
| created_at | timestamp | No |
| difficulty | varchar | No |
| question_count | integer | No |
| exam_id | bigint | No |

Foreign key:

`exam_id` references `exams(id)`.

These rules support examination question allocation
and the adaptive examination engine.

### 4.6 exam_assignments

Stores the relationship between an examination
and the students assigned to it.

| Column | PostgreSQL type | Nullable |
|---|---|---|
| id | bigint | No |
| active | boolean | No |
| assigned_at | timestamp | No |
| assigned_by_id | bigint | No |
| exam_id | bigint | No |
| student_id | bigint | No |

Foreign keys:

- `assigned_by_id` references `users(id)`
- `exam_id` references `exams(id)`
- `student_id` references `users(id)`

The `active` flag allows the application to
represent active and revoked assignments.

Both `assigned_by_id` and `student_id` reference
the users table but describe different roles.

### 4.7 exam_attempts

Stores each student's examination attempt.

| Column | PostgreSQL type | Nullable |
|---|---|---|
| id | bigint | No |
| deadline_at | timestamp | No |
| score | double precision | No |
| started_at | timestamp | No |
| status | varchar | No |
| submitted_at | timestamp | Yes |
| exam_id | bigint | No |
| student_id | bigint | No |

Foreign keys:

- `exam_id` references `exams(id)`
- `student_id` references `users(id)`

The application manages attempt lifecycle states,
including in-progress, submitted, and expired
attempts.

The deadline is determined by examination timing
and attempt duration rules.

### 4.8 exam_attempt_questions

Stores question selections and student answers
within an examination attempt.

| Column | PostgreSQL type | Nullable |
|---|---|---|
| id | bigint | No |
| question_order | integer | No |
| attempt_id | bigint | No |
| question_id | bigint | No |
| selected_option_id | bigint | Yes |

Foreign keys:

- `attempt_id` references `exam_attempts(id)`
- `question_id` references `questions(id)`
- `selected_option_id` references `question_options(id)`

`selected_option_id` is nullable, allowing an
attempt question to exist before an answer is
selected.

The `question_order` column records the position
of a question in an attempt.

## 5. Verified Foreign-Key Relationships

The following 12 relationships were retrieved
directly from the PostgreSQL system catalog.

| Source table | Column | Referenced table |
|---|---|---|
| question_options | question_id | questions |
| questions | created_by | users |
| exams | created_by | users |
| exam_question_rules | exam_id | exams |
| exam_attempt_questions | selected_option_id | question_options |
| exam_attempt_questions | question_id | questions |
| exam_attempt_questions | attempt_id | exam_attempts |
| exam_attempts | student_id | users |
| exam_attempts | exam_id | exams |
| exam_assignments | assigned_by_id | users |
| exam_assignments | student_id | users |
| exam_assignments | exam_id | exams |

These are actual database foreign-key relationships,
not only relationships inferred from JPA entities.

Foreign-key deletion policies, unique constraints,
indexes, and check constraints are not included
in this verification snapshot.

## 6. Database Design Decisions

### Separation of Questions and Options

The questions table stores question metadata.

The question_options table stores possible answers.

This separates question definitions from their
answer choices.

### Separation of Exams and Question Rules

Examination configuration is stored in `exams`.

Difficulty allocation is stored in
`exam_question_rules`.

This allows an examination to have multiple
difficulty rules without duplicating exam metadata.

### Examination Assignments

`exam_assignments` connects students and exams.

The application checks active assignments before
permitting students to begin examination attempts.

### Attempt-Specific Questions

`exam_attempt_questions` records which questions
appear in each attempt and which options are
selected.

This is especially important for adaptive
examinations because question selection can vary
between students.

### Examination Analytics

ExamSphere derives analytics from examination,
attempt, question, and answer records.

The inspected schema does not contain a separate
analytics summary table.

## 7. Database Migrations

ExamSphere uses Flyway to manage database schema
changes.

Migration scripts are stored under:

`backend/src/main/resources/db/migration/`

Flyway records applied migrations in:

`flyway_schema_history`

### View Migration History

```bash
docker exec exam-postgres psql \
  -U exam_user \
  -d exam_platform \
  -P pager=off \
  -c "SELECT installed_rank, version, description, success FROM flyway_schema_history ORDER BY installed_rank;"
```

The migration history should be checked against
the SQL migration files before adding new schema
versions.

Existing migrations should not be rewritten after
being applied to shared or deployed databases.

## 8. Database Inspection Commands

### List Application Tables

```bash
docker exec exam-postgres psql \
  -U exam_user \
  -d exam_platform \
  -c "\dt"
```

### Inspect a Table

```bash
docker exec exam-postgres psql \
  -U exam_user \
  -d exam_platform \
  -c "\d+ exam_attempts"
```

### List Foreign Keys

```sql
SELECT
    conrelid::regclass AS source_table,
    confrelid::regclass AS target_table,
    pg_get_constraintdef(oid) AS relationship
FROM pg_constraint
WHERE contype = 'f'
  AND connamespace = 'public'::regnamespace
ORDER BY source_table, target_table;
```

## 9. Time Zone Considerations

The current schema uses PostgreSQL
`timestamp without time zone` columns.

These columns do not store a time-zone offset.

The local Docker deployment currently aligns its
application time zone with Asia/Kolkata.

This is a temporary local-environment convention,
not a complete time-zone architecture.

Future work should normalize timestamp handling,
preferably using a consistent UTC-based strategy
with explicit client-side time-zone conversion.

Any transition must account for existing stored
timestamps to avoid changing their meaning.

## 10. Data Integrity and Production Considerations

The following items should be reviewed before
production deployment:

- Primary-key and unique constraints
- Foreign-key deletion and update behavior
- Indexes for frequently queried columns
- Database backup and restore procedures
- Consistent timestamp handling
- Database migration rollback strategy
- Sensitive credential management
- Transaction and concurrency behavior
- Pagination and query performance
- Data retention and archival policies

Examination marks and scores currently use
`double precision`. If exact decimal calculations
are required, a future migration could evaluate
PostgreSQL `numeric` types.

Schema changes must be implemented through
versioned, tested Flyway migrations.

## 11. Current Status

The database schema has been inspected and the
following properties verified:

- Eight application tables
- Sixty application columns
- Twelve foreign-key constraints
- Column data types and nullability

Additional constraint and index verification
remains to be completed.

## Repository

https://github.com/shandy05/adaptive-examination-platform
