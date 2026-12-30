@'
# NeuroForge Nexus

**Enterprise Software Lifecycle & DevOps Management System**

A single platform to **Plan → Build → Test → Release → Monitor** software projects, with role-based access control.

---

## Milestones

| # | Milestone | Features |
|---|-----------|----------|
| **M1** | Login & Project Management | Register, Login, User Approval, RBAC, Projects, Roles |
| **M2** | Task Management | Sprints, Tasks, Kanban Board (To Do / In Progress / Done) |
| **M3** | Automatic Build & Testing | CI/CD Pipeline, Build History, Release History, Step-by-Step Approve |
| **M4** | Release & Monitoring | Service Health, Resources, Blue-Green Deployment, Alerts, Log Analysis, Rollback Validation |

---

## Tech Stack

- **Backend** — Java 21, Spring Boot 3.4, PostgreSQL (Supabase)
- **Frontend** — Angular 17 (TypeScript)
- **DevOps** — Docker, Jenkins

---

## Roles (RBAC)

| Role | Permissions |
|------|-------------|
| **Admin** | Approve users, manage roles, delete projects, create sprints/tasks |
| **Project Manager** | Create projects, sprints, tasks, assign team |
| **Developer** | Update task status on Kanban |
| **Tester** | Update task status, test tasks |
| **DevOps Engineer** | CI/CD pipeline, release, blue-green, monitoring |

---

## Run Locally

### 1. Backend

```powershell
cd nexus

# Set database env vars
$env:SPRING_DATASOURCE_URL="jdbc:postgresql://aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require&prepareThreshold=0"
$env:SPRING_DATASOURCE_USERNAME="postgres.tdctyymtxutmadhdkuzr"
$env:SPRING_DATASOURCE_PASSWORD="YOUR_PASSWORD"

# Build and run
.\mvnw.cmd clean package -DskipTests
.\mvnw.cmd spring-boot:run
