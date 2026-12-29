# ProjectFlow – entity-relationship diagram

The PRD's own diagram was lost (the file contains only diagram CSS), so this one is derived from the implemented schema in [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma). It shows the **19 MVP tables**; the PRD's other tables (sprints, worklogs, releases, milestones, custom fields, workflows, issue links, attachments, roles/permissions) are deferred. Only the important columns are drawn.

```mermaid
erDiagram
    organizations ||--o{ users : "employs (users.organization_id is NULL only for the Super Admin)"
    organizations ||--o{ departments : has
    organizations ||--o{ teams : has
    organizations ||--o{ projects : owns
    organizations ||--o{ labels : has
    organizations ||--o{ invitations : issues
    organizations ||--o{ notifications : scopes
    organizations |o--o{ audit_logs : "scopes (optional)"

    departments |o--o{ users : groups
    departments |o--o{ teams : groups
    users |o--o{ teams : "leads (lead_id)"
    teams ||--o{ team_members : has
    users ||--o{ team_members : "belongs to"

    users ||--o{ projects : "manages (manager_id)"
    projects ||--o{ project_members : has
    users ||--o{ project_members : "belongs to"
    projects ||--o{ issue_statuses : "workflow"
    projects ||--o{ issues : contains

    issue_statuses ||--o{ issues : "current status"
    users |o--o{ issues : "assigned to (assignee_id)"
    users ||--o{ issues : "reported by (reporter_id)"
    issues |o--o{ issues : "parent / children"
    issues ||--o{ issue_comments : has
    users ||--o{ issue_comments : writes
    issues ||--o{ issue_history : logs
    users ||--o{ issue_history : "acts (actor_id)"
    issues ||--o{ issue_labels : tagged
    labels ||--o{ issue_labels : tags
    issues ||--o{ watchers : "followed by"
    users ||--o{ watchers : follows

    users ||--o{ notifications : receives
    users ||--o{ invitations : "is invited via"
    users ||--o{ refresh_tokens : "has sessions"
    users ||--o{ password_reset_tokens : requests

    organizations {
        uuid id PK
        string name
        string slug UK
        bool is_active
    }
    users {
        uuid id PK
        uuid organization_id FK "nullable: Super Admin only"
        string email UK "platform-wide, lower-case"
        string password_hash "null until invitation accepted"
        enum role "SUPER_ADMIN ORG_ADMIN PROJECT_MANAGER TEAM_LEAD MEMBER VIEWER"
        uuid department_id FK
        bool is_active
        timestamp deleted_at "soft delete"
    }
    departments {
        uuid id PK
        uuid organization_id FK
        string name "unique per organization"
    }
    teams {
        uuid id PK
        uuid organization_id FK
        uuid department_id FK
        uuid lead_id FK
        string name "unique per organization"
    }
    team_members {
        uuid team_id PK
        uuid user_id PK
        uuid organization_id
    }
    projects {
        uuid id PK
        uuid organization_id FK
        string key "unique per organization, e.g. JLR"
        string name
        uuid manager_id FK
        enum status "PLANNING ACTIVE ON_HOLD COMPLETED"
        enum visibility "PRIVATE ORGANIZATION"
        int issue_counter "atomic source of task numbers"
        timestamp archived_at
        timestamp deleted_at "soft delete"
    }
    project_members {
        uuid project_id PK
        uuid user_id PK
        uuid organization_id
    }
    issue_statuses {
        uuid id PK
        uuid organization_id
        uuid project_id FK
        string name "unique per project"
        enum category "TODO IN_PROGRESS DONE"
        int position
    }
    issues {
        uuid id PK
        uuid organization_id
        uuid project_id FK
        int number "unique per project; key = project.key-number"
        enum type "EPIC STORY TASK SUBTASK BUG ENHANCEMENT TEST_TASK"
        string summary
        uuid status_id FK
        enum priority "CRITICAL HIGH MEDIUM LOW"
        uuid assignee_id FK
        uuid reporter_id FK
        uuid parent_id FK
        date due_date
        timestamp completed_at
        timestamp deleted_at "soft delete"
    }
    labels {
        uuid id PK
        uuid organization_id FK
        string name "unique per organization"
    }
    issue_labels {
        uuid issue_id PK
        uuid label_id PK
        uuid organization_id
    }
    watchers {
        uuid issue_id PK
        uuid user_id PK
        uuid organization_id
    }
    issue_comments {
        uuid id PK
        uuid organization_id
        uuid issue_id FK
        uuid author_id FK
        timestamp deleted_at "soft delete"
    }
    issue_history {
        uuid id PK
        uuid organization_id
        uuid issue_id FK
        uuid actor_id FK
        string field
        string old_value
        string new_value
    }
    notifications {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        enum type
        uuid issue_id
        timestamp read_at
    }
    audit_logs {
        uuid id PK
        uuid organization_id FK "nullable"
        uuid actor_id "no FK: history must survive the user"
        string action
        string entity_type
        json metadata
    }
    invitations {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        string token_hash UK
        timestamp expires_at
        timestamp accepted_at
    }
    refresh_tokens {
        uuid id PK
        uuid user_id FK
        uuid family_id "rotation family"
        string token_hash UK
        timestamp revoked_at
    }
    password_reset_tokens {
        uuid id PK
        uuid user_id FK
        string token_hash UK
        timestamp used_at
    }
```

## Database design rules (PRD section 7) and how each is applied

| Rule | How it is applied |
|---|---|
| Every organization-owned record carries an organization ID | `organization_id` is on every tenant table, including join tables (`team_members`, `project_members`, `issue_labels`, `watchers`). Exceptions: `organizations` itself, and the user-scoped token tables (`refresh_tokens`, `password_reset_tokens`), which are reached through `users`. `users.organization_id` is nullable only for the platform Super Admin. The API takes the organization from the verified token, never from the request. |
| UUID primary keys | `uuid` PKs everywhere (composite UUID pairs on join tables). Users see human-readable keys instead. |
| Human-readable project and issue keys | `projects.key` (unique per organization) and `issues.number` (unique per project, handed out by the atomic `projects.issue_counter`); the task key `KEY-n` is derived, not stored. |
| Foreign key constraints | Defined for every relationship; children of projects, teams, issues and users' tokens cascade on delete. |
| `created_at`, `updated_at`, `created_by`, `updated_by` | `created_at`/`updated_at` on all main tables. `created_by`/`updated_by` are on organizations, users, departments, teams, projects and issues as **plain UUID columns without a foreign key**, so deactivating or removing a user can never block history. Append-only/log tables carry `created_at` only. |
| Soft deletion for important business records | `deleted_at` on users, projects, issues and comments, and every query filters it. Departments and teams are hard-deleted (nothing depends on their history). The MVP offers archive (projects) and deactivate (users) rather than delete. |
| Attachment metadata in the DB, files in object storage | Deferred together with attachments (no `issue_attachments` table yet). |
| Indexes on organization, project, assignee, status, due date | `issues` indexes: `organization_id`, `(organization_id, deleted_at)`, `project_id`, `assignee_id`, `status_id`, `due_date`, `parent_id`; plus tenant indexes on every other table. |
| Immutable audit records for critical actions | `audit_logs` rows can only be inserted: the first migration (`backend/prisma/migrations/20261201000000_init`) adds triggers that reject `UPDATE`, `DELETE` and `TRUNCATE`. |

Deviation from the PRD table list: roles are an enum on `users` (no `roles`, `permissions`, `user_roles`), and tables for deferred modules are not created yet.
