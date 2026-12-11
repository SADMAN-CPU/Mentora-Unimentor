# Mentora-Unimentor — Project Context & Architecture

**Snapshot:** 11 December 2026, Asia/Dhaka. **Basis:** current working tree, including existing uncommitted changes. This reference documents actual source behavior and separately identifies proposed requirements. Only this file was created; existing code, configuration, data, and `MEMBER2_AUDIT_REPORT.md` were preserved.

**Verification limits:** Routes, controllers, frontend calls, schemas, and authorization were traced. In-memory checks confirmed the career-journey schema mismatch and inventoried all API routes without running their imports' filesystem side effects. Frontend lint was run. Earlier focused checks in this conversation exercised profile/auth/search controllers with mocked database methods. No live MongoDB connection, browser acceptance flow, deployment, upload, seed script, or database write was performed. COMPLETE below means the scoped implementation is present across the relevant layers—not production certification.

## 1. Purpose, users, and workflow

Mentora connects junior university students with senior students, alumni, and industry experts. The implemented core comprises registration/login, profiles, alumni career histories, mentor document verification, and mentorship requests. Matching intelligence, anonymous Q&A, session management, skill roadmaps, and feedback remain largely proposed work.

| Role | Actual permissions |
| --- | --- |
| Junior Student | Edit own skills/interests/career goal; browse directory; send and view own mentorship requests; use forwarding API for own suggested requests. |
| Senior Student | Create/edit own mentor profile; submit student ID for verification; handle received requests once verified. No junior-profile/request-sending permission. |
| Alumni | Mentor permissions plus editing own career journey; verification uses graduation record. |
| Industry Expert | Mentor permissions; verification uses company ID. |
| Admin | List pending verifications, download private documents, approve/reject submissions. Cannot self-register as Admin. |
| Any authenticated user | Read own User profile, browse alumni journeys and the verified-mentor directory. Some read APIs have broader access than their frontend pages. |

Role strings are exact, case-sensitive enums (`server/models/User.js:24–34`). Backend checks determine authority; UI guards are navigation controls.

**Implemented workflow:** Register with one of four public roles → log in → role-specific dashboard → junior edits profile, or mentor creates profile → mentor uploads role-appropriate evidence → admin reviews → approved mentor appears in directory and can accept/decline/suggest alternatives → junior sees request status. Alumni can publish career histories separately. Acceptance currently changes only a request's status; it creates no session, roadmap, notification, or separate mentorship entity.

**Request state machine:** `Pending → Accepted | Declined | Suggested`; forwarding API creates a new `Pending` request to the suggested mentor and changes the original to `Forwarded`. The current UI instead creates an ordinary new request, leaving the original `Suggested` (see defects).

**Verification state machine:** `pending → approved | rejected`; rejected submissions reuse the same record and return to `pending` with a new document. Approved/pending resubmission is blocked. Approval updates both Verification and `User.verified` in a transaction.

## 2. Technical architecture

```mermaid
flowchart LR
  UI[React SPA / React Router] --> AX[Axios + bearer JWT]
  AX --> API[Express routes + auth middleware]
  API --> CT[Controllers]
  CT --> ODM[Mongoose models]
  ODM --> DB[(MongoDB / intended Atlas)]
  API --> UP[Multer verification upload]
  UP --> FS[Private server filesystem]
  CT --> FS
```

| Location / technology | Actual responsibility |
| --- | --- |
| `client/src/main.jsx:8–15`, `App.jsx:24–139` | React root, StrictMode, AuthProvider, BrowserRouter and guarded pages. |
| `client/src/pages/` | Page-level forms, local state, API calls, error/loading handling. No separate frontend service/state-management layer. |
| `client/src/context/AuthContext.jsx`, `components/ProtectedRoute.jsx` | Current user/session state; role and verified-route guards. |
| `client/src/api/axiosClient.js:4–16` | Shared Axios instance; hardcoded local API origin and bearer-token injection. |
| `client/src/index.css`, `App.css` | Plain CSS and some inline styles. `main.jsx:6` imports index.css; App.css is not imported in inspected source. Tailwind is **not installed/configured** in the inspected manifests/source. |
| `client/package.json:6–31` | React/React DOM 19, React Router 7, Axios; Vite 8 and ESLint 10 tooling. React plugin/compiler dependencies are declared, but no Vite config was found; template README claims are not proof of compiler activation. |
| `server/server.js:1–52` | Express 5 application; CORS, JSON body parsing, five router mounts, API 404 handler, error handler; connects database before listening. |
| `server/routes/`, `controllers/`, `middleware/` | HTTP routing, business logic, JWT/Admin protection, and multipart upload handling. CommonJS backend; ES module frontend. |
| `server/models/`, `config/db.js` | Mongoose 9 schemas and one process-wide default MongoDB connection. |
| `server/scripts/` | Admin creation/password reset utilities; careerJourney.js is an imported validator, despite its scripts location. |
| Root and server package manifests | Runtime dependencies are split: Express/Mongoose/CORS/dotenv live at repository root; bcrypt/Multer/JWT are declared in server. Backend relies on parent package resolution. |
| Git / Postman | Git working tree and Postman workspace metadata exist. No CI workflow or automated API-test runner was found in the inspected configuration. No remote/deployment state was verified. |

### Frontend routes

`App.jsx:38–132` registers public `/register`, `/login`; authenticated `/dashboard`, `/alumni`; junior-only `/student-profile`, `/find-mentor`, `/my-requests`; mentor-only `/mentor-profile`, `/mentor-verification`; verified-mentor-only `/mentor-requests`; Admin-only `/admin/verifications`. `/` redirects to registration; unknown paths redirect to dashboard. `Home.jsx` and `Navbar.jsx` exist but are not mounted. Navbar's profile links use obsolete `/profile/student` and `/profile/mentor` paths (`Navbar.jsx:26–32`).

### Communication and authentication

1. Registration normalizes email, validates role/email/password length, hashes passwords using bcrypt cost 10, and creates User (`authController.js:7–107`). Admin scripts use cost 12.
2. Login compares the password and signs a JWT containing `userId`, expiring after seven days (`authController.js:113–174`).
3. AuthContext stores the token in sessionStorage under `mentora_token`, then loads `/api/auth/me`. Axios sends `Authorization: Bearer …`; no cookie authentication is implemented (`AuthContext.jsx:37–84`; `axiosClient.js:8–16`).
4. Backend `protect` verifies JWT and fetches the current User excluding password; missing/invalid tokens or users receive 401 (`server/middleware/authMiddleware.js:4–42`). Role/verification changes therefore apply on subsequent API requests.
5. Controllers constrain updates/queries to `req.user._id`; Admin middleware and verified-mentor checks add feature authorization. No refresh-token or token-revocation mechanism is present. Password reset does not invalidate already-issued JWTs.

API responses generally contain `message` plus `user`, `profile`, `verification`, `alumni`, `request`, or `requests`; request APIs additionally use `success`. Lists often contain `count`. Errors generally expose `message`; request-controller catches return raw `error.message`. Uploads use multipart FormData; admin document reads use a blob response. CORS is enabled without an origin allowlist (`server/server.js:14–15`).

## 3. Database and file-storage architecture

`server/config/db.js:3–10` calls `mongoose.connect(process.env.MONGO_URL)`; failure exits the process. `server/server.js:42–49` waits for connection before listening. Atlas is the intended database host from the project brief; source uses a generic MongoDB connection and does not establish actual cluster topology, access rules, backups, or deployment health. No credentials or connection strings were inspected or reproduced.

There are **four top-level Mongoose models**. All receive automatic `_id`, `createdAt`, `updatedAt`, and default Mongoose versioning. Default collection names are `users`, `mentorprofiles`, `verifications`, and `mentorshiprequests`. ObjectId references support population; they do not independently enforce foreign-key existence or cascade deletion. Controllers perform selected role/existence checks.

| Model and source | Fields, defaults, validation, relationships |
| --- | --- |
| **User** — `server/models/User.js:3–61` | Required trimmed `name`; required unique lowercase/trimmed `email`; required `password` containing a controller-generated hash. `role`: five-role enum, default Junior Student. `department`: string default empty. `skills`, `interests`: string arrays default empty. `careerGoal`: trimmed string default empty. `verified`: boolean default false. Email format/password rules are controller checks, not schema checks. Password is not globally excluded by schema; read queries must project it out. |
| **MentorProfile** — `server/models/MentorProfile.js:58–130` | Required unique `userId → User` (at most one profile/user); required trimmed `department`; `skills`: empty string array; trimmed `company`, `expertise`: empty strings. `weeklyAvailability`: embedded slots with weekday enum and string `startTime`/`endTime`; fields are not required and no time format/order/timezone constraint exists. `careerJourney`: embedded array, default empty. No careerTrack field. |
| **Career journey subdocument** — same file `:8–55` | Required `stage` enum University/Internship/Job/Current Role; required trimmed `organization`, `role`; Date `startDate`/`endDate` default null; trimmed `description` default empty; `skillsLearned` string array default empty; own `_id`. **Mismatch:** validator/UI use startYear/endYear instead, which schema casting discards. |
| **Verification** — `server/models/Verification.js:4–54` | Required unique `userId → User`; required `documentType` enum student_id/graduation_record/company_id; required `documentPath` string. `status`: pending/approved/rejected, default pending. `adminNote`: empty string, maximum 500. `reviewedBy → User`: nullable; `reviewedAt`: nullable Date. Rejection resubmission overwrites the same record, not an audit-history collection. |
| **MentorshipRequest** — `server/models/MentorshipRequest.js:4–57` | Required `junior → User`, `mentor → User`; required trimmed `reason`, `goalStatement`, each max 1000. `status`: Pending/Accepted/Declined/Suggested/Forwarded, default Pending. Nullable `suggestedMentor → User`. Non-unique compound index on junior/mentor/status; duplicate pending prevention is a controller pre-check, not a uniqueness constraint. |

**Additional validation:** Junior profile PUT requires string arrays for skills/interests and a string careerGoal, trims values, and updates only the authenticated junior (`profileController.js:13–55`). Mentor profile creation checks department/types; updates allowlist fields and use `runValidators`. Career journeys are alumni-only; the validator limits ten entries, text lengths (organization/role 100, description 300), valid year bounds/order, one Current Role, and sorts by stage/year (`server/scripts/careerJourney.js:4–126`). Its returned fields disagree with the schema.

**Data retrieval:** Profile queries use own user ID. Mentorship lists populate mentor/junior/suggested mentor and sort newest first (`mentorshipRequestController.js:130–166`). Received requests intentionally include junior name/email/department; they are not anonymous Q&A. Directory reads verified User records with only password excluded and does not join MentorProfile (`:18–29`). Alumni browsing selects profile/journey fields, populates Alumni users, limits 100 before sorting verified users first, and includes unverified alumni (`mentorController.js:229–260`). There is no general pagination contract.

**Verification documents:** Multer writes random filenames under `server/private_uploads/verification`; MongoDB stores only the absolute document path. Upload middleware creates the directory on import, accepts matching extension/MIME for PDF/JPG/JPEG/PNG, and limits files to 5 MiB (`verificationUpload.js:8–72`). It checks supplied MIME/extension, not file signatures. Documents are not statically served. Admin download validates the path stays inside the private directory (`adminVerificationController.js:37–100`). Rejected-file replacement deletes the old file after successful update; invalid submissions attempt cleanup. Durable filesystem storage is required across deploys/instances. `.gitignore:1–5` excludes dependencies and .env, but not this private-upload folder.

## 4. Requirements versus implementation, by module and owner

**Legend:** COMPLETE = scoped implementation present; PARTIAL = foundation/subset exists; MISSING = no feature implementation found; BROKEN = existing flow contains a confirmed integration defect. These labels do not establish live operational readiness.

| Module / member | Assigned feature | Status | Actual evidence / gap |
| --- | --- | --- | --- |
| 1 / Member 1 | Registration and role selection | COMPLETE | Register form → auth route/controller → User; four public roles, Admin denied. `Register.jsx:66–89,152–158`; `authController.js:7–107`. Validation inconsistency remains below. |
| 1 / Member 1 | Career journey | BROKEN | Editor, validator, storage, browsing exist, but year fields are discarded. `MentorProfile.jsx:155–164,277–286`; `careerJourney.js:108–114`; model `MentorProfile.js:33–40`. Text/stages can persist. |
| 1 / Member 2 | Junior profile | COMPLETE | Own skills/interests/free-text goal read/write with backend junior restriction. `StudentProfile.jsx:37–62,125–129`; `profileController.js:13–55`. Error recovery needs repair. |
| 1 / Member 2 | Mentor profile | PARTIAL | Own department/skills/company/expertise/availability create/read/update implemented; multi-slot preservation and validation incomplete. `mentorController.js:11–225`; `MentorProfile.jsx:142–152,262–305`. Journey defect owned jointly with Member 1's feature. |
| 1 / Member 3 | Mentor verification | BROKEN | Upload, review, approval transaction, rejection/resubmission implemented. Status page calls nonexistent route and suppresses its 404. `MentorVerification.jsx:35–49`; `verificationRoutes.js:26–29`. |
| 2 / Member 1 | Mentorship requests | PARTIAL | Send/own list/received list/accept/decline/suggest APIs and UI exist. Dedicated forwarding API is not used by UI; concurrency safeguards incomplete. `mentorshipRequestController.js:40–428`; `MyRequests.jsx:32–49`; `MentorRequests.jsx:14–78`. |
| 2 / Member 2 | Mentor search/filter | PARTIAL | Verified dropdown only; no department/skills/company/career-track/type/availability filters. API ignores query parameters and omits mentor-profile join. `FindMentor.jsx:16–35,94–109`; `mentorshipRequestController.js:18–29`. Alumni substring search is a separate limited feature (`AlumniJourneys.jsx:73–92`). |
| 2 / Member 2 | Anonymous Q&A | MISSING | No question/answer model, router, page, or mentor-safe author projection. Existing request inbox reveals student identity. |
| 2 / Member 3 | Compatibility scores and recommendations | MISSING | No scoring/ranking engine, matching endpoint/model/UI. A mentor manually suggesting another mentor is not algorithmic recommendation. |
| 3 / Member 1 | Session booking and reminders | MISSING | No session model/API/calendar, notification transport, scheduler, or reminder worker. Weekly availability is only profile data. |
| 3 / Member 2 | Career goals | PARTIAL | Free-text User.careerGoal exists; selectable goals/catalog and roadmap linkage absent. `StudentProfile.jsx:216–222`; `User.js:50–54`. Request goalStatement remains separate. |
| 3 / Member 2 | Semester skill roadmap and progress | MISSING | No assignment/semester/milestone/progress model, API, or pages. Career history is not a student roadmap. |
| 3 / Member 3 | Ratings and reviews | MISSING | No feedback model/API/UI or completed-session eligibility logic. Verification review is a different feature. |
| 3 / Member 3 | Admin dashboard | PARTIAL | Role dashboard links to pending verification review only. No broader session/feedback/user oversight or analytics. `Dashboard.jsx:176–187`; `AdminVerification.jsx:19–24,86–139`. Full dashboard acceptance criteria were not supplied. |

Absence findings use the complete model/router inventories, backend mounts (`server/server.js:6–21`), frontend route registry (`client/src/App.jsx:12–132`), and targeted feature searches in application source. No absent feature is inferred solely from missing UI.

## 5. API inventory

Paths below are actual registered routes. **Auth** = valid bearer JWT; **Mentor** = Senior Student/Alumni/Industry Expert; **Verified mentor** additionally requires current `User.verified === true`. Controller names refer to files under `server/controllers/` as keyed below. All `/api` paths are mounted in `server/server.js:17–21`.

| Method | Endpoint | Controller | Access and purpose |
| --- | --- | --- | --- |
| GET | `/` | Inline, server.js:23 | Public server-running text; not a database readiness probe. |
| POST | `/api/auth/register` | authController.registerUser | Public; create non-admin account. |
| POST | `/api/auth/login` | authController.loginUser | Public; validate credentials, return JWT. |
| GET | `/api/auth/me` | profileController.getMyProfile | Auth; own User without password. |
| PUT | `/api/auth/me` | profileController.updateMyProfile | Auth + Junior; own skills/interests/careerGoal. |
| POST | `/api/mentor/profile` | mentorController.createMentorProfile | Auth + Mentor; create own profile. Verification not required. |
| GET | `/api/mentor/profile/me` | mentorController.getMyMentorProfile | Auth; query own profile, 404 if absent. No explicit mentor-role guard. |
| PUT | `/api/mentor/profile/me` | mentorController.updateMentorProfile | Auth + Mentor; update own allowlisted fields. |
| GET | `/api/mentor/alumni` | mentorController.getAlumniCareerJourneys | Auth; alumni with nonempty career journeys. |
| POST | `/api/verification/submit` | verificationController.submitVerification | Auth + Mentor + existing profile; upload evidence, create/resubmit verification. |
| GET | `/api/verification/me` | verificationController.getMyVerification | Auth; own status/note/timestamps; no explicit role guard. |
| GET | `/api/admin/verifications` | adminVerificationController.getPendingVerifications | Auth + Admin; pending queue with user name/email/role. |
| GET | `/api/admin/verifications/:id/document` | adminVerificationController.getVerificationDocument | Auth + Admin; private file download. |
| PATCH | `/api/admin/verifications/:id/approve` | adminVerificationController.approveVerification | Auth + Admin; approve pending request and verify User transactionally. |
| PATCH | `/api/admin/verifications/:id/reject` | adminVerificationController.rejectVerification | Auth + Admin; reject pending request with mandatory note. |
| GET | `/api/mentorship-requests/mentors` | mentorshipRequestController.getMentors | Auth; all verified users in mentor roles; no search filters. |
| POST | `/api/mentorship-requests` | mentorshipRequestController.sendRequest | Auth + Junior; send to verified mentor, reject existing pending pair. |
| GET | `/api/mentorship-requests/my` | mentorshipRequestController.getMyRequests | Auth + Junior; own requests. |
| GET | `/api/mentorship-requests/received` | mentorshipRequestController.getReceivedRequests | Auth + Verified mentor; own received requests. |
| PUT | `/api/mentorship-requests/:id/accept` | mentorshipRequestController.acceptRequest | Auth + Verified mentor; accept own pending request. |
| PUT | `/api/mentorship-requests/:id/decline` | mentorshipRequestController.declineRequest | Auth + Verified mentor; decline own pending request. |
| PUT | `/api/mentorship-requests/:id/suggest` | mentorshipRequestController.suggestMentor | Auth + Verified mentor; suggest another verified mentor for own pending request. |
| POST | `/api/mentorship-requests/:id/forward` | mentorshipRequestController.forwardRequest | Auth + Junior; forward own Suggested request; destination must still be verified. |

**Route evidence:** `server/routes/authRoutes.js:18–27`, `mentorRoutes.js:14–26`, `verificationRoutes.js:18–29`, `adminRoutes.js:14–38`, `mentorshipRequestRoutes.js:19–33`. Inventory confirmed: **22 API routes + one root route**. No Q&A, recommendation, session, roadmap, or rating endpoints exist.

**Payload contracts:** Register takes name/email/password/role/department; login email/password. Junior profile PUT requires skills/interests arrays and careerGoal string. Mentor profile accepts department/skills/company/expertise/weeklyAvailability and alumni-only careerJourney. Verification takes multipart `documentType` and file `document`. Reviews take `adminNote` (optional for approval, required for rejection, max 500). Request creation takes `mentor`, `reason`, `goalStatement` (`goal` accepted as alias); suggestion takes `suggestedMentor`; accept/decline/forward need no body. Unknown API paths receive JSON 404; malformed JSON receives 400 (`server/server.js:27–39`).

## 6. Running the existing project

Commands below are documentation only; installations, servers, builds, and admin scripts were **not** executed during this audit. Use a Node/npm version compatible with the checked-in manifests/lockfiles; no project Node engine pin was found. There is no root start script or configured npm workspace.

```sh
# From repository root: all three installs are needed with current dependency layout.
npm ci
npm --prefix server ci
npm --prefix client ci

# Terminal 1: backend (run here so dotenv resolves server/.env)
cd server
npm run dev
# Alternative without nodemon: npm start

# Terminal 2: frontend, starting from repository root
cd client
npm run dev
```

The backend defaults to port 5050. Frontend is served by Vite; use the URL it prints. Axios currently assumes the backend is at localhost port 5050 even if PORT changes. Clean-install/lockfile consistency was not verified, especially with existing manifest/lockfile edits. If `npm ci` fails, investigate the mismatch rather than replacing lockfiles blindly.

| Environment variable NAME | Purpose |
| --- | --- |
| `MONGO_URL` | Required backend MongoDB connection configuration. |
| `JWT_SECRET` | Required JWT signing/verification configuration. |
| `PORT` | Optional backend listener configuration. |
| `ADMIN_EMAIL` | Admin creation/reset utility target account. |
| `ADMIN_PASSWORD` | Admin creation/reset utility password input; never store in documentation. |

No frontend environment variable is currently read. dotenv loads from the process working directory (`server/server.js:1`; admin scripts `:1–2`); supply the names above via environment or the backend's local .env. Never put backend secrets in frontend configuration.

| Command / directory | Current behavior |
| --- | --- |
| `npm run dev` / client | Vite dev server. |
| `npm run build` / client | Vite production build. Not run during this read-only audit. |
| `npm run preview` / client | Preview a prior frontend build. |
| `npm run lint` / client | ESLint; **executed, failed with eight errors**. |
| `npm start`, `npm run dev` / server | Node or nodemon server startup. |
| `npm test` / server | Placeholder that prints no test specified and exits 1; not a test suite. |
| `node scripts/createAdmin.js` / server | Database-writing utility; creates Admin only when email does not exist; password minimum 12. Not run. |
| `node scripts/resetAdminPassword.js` / server | Database-writing utility; resets existing Admin password; minimum 16 and placeholder rejection. Not run. |

## 7. Confirmed defects, integration risks, and blockers

| Priority | Finding and evidence | Development implication |
| --- | --- | --- |
| P0 | **Career years lost:** validator/UI send startYear/endYear; schema stores startDate/endDate. In-memory model casting drops both years and leaves dates null. `careerJourney.js:90–114`; model `MentorProfile.js:33–40`; UI `MentorProfile.jsx:283–284`. | Agree one representation across schema/validator/editor/browser. Inspect existing data before migration; already-discarded years cannot be recovered from these records alone. Validator also omits schema skillsLearned. |
| P0 | **Verification status route mismatch:** UI GET `/verification/my-verification` has no backend route; actual endpoint is `/verification/me`. UI suppresses 404 as absence. `MentorVerification.jsx:38–49`; `verificationRoutes.js:26–29`. | Reload cannot recover pending/rejected status or rejection note. Upload/admin APIs should be preserved while fixing the client contract. |
| P1 | **Forwarding UI bypass:** MyRequests POSTs ordinary request creation rather than `/:id/forward`. `MyRequests.jsx:32–49`; `mentorshipRequestController.js:355–414`. | Original stays Suggested; repeated action can create another request after the earlier destination request leaves Pending. Wire intended endpoint and verify lifecycle. |
| P1 | **Concurrency/atomicity risk:** duplicate request pre-check plus non-unique index; transitions use find-then-save; forwarding saves two documents without transaction. `mentorshipRequestController.js:86–104,198–211,393–414`; model `MentorshipRequest.js:53–57`. | Concurrent submissions/actions can race; forwarding can partially succeed. Source-derived risk, not load-tested. |
| P1 | **Availability data loss/validation:** editor reads slot zero then replaces whole array with one slot; schema accepts reversed time strings. `MentorProfile.jsx:142–152,268–274`; model `:95–118`. | Preserve all slots and define time semantics before search/booking depends on them. |
| P1 | **Auth state drift:** Dashboard logout only removes token, leaving AuthContext.user populated; Dashboard reloads its own user independently, while route guards use context. `Dashboard.jsx:21–23,35–38`; `AuthContext.jsx:32–47`; `ProtectedRoute.jsx:16–34`. MentorVerification imports but never calls refreshUser (`:22`). | Stale route access/verification state can persist until context refresh/reload. Backend still enforces JWT and current-user permissions. |
| P1 | **Deployment packaging/storage:** backend runtime packages are split across root/server; uploads are local absolute paths; API origin is hardcoded localhost. | Server-only deployment is not self-contained; persistent/shared uploads and API-origin configuration need explicit deployment decisions. Atlas connectivity/transaction capability remains unverified. |
| P2 | **Validation and error recovery gaps:** Register enforces stronger name/password rules than backend; StudentProfile hides form after any error. `Register.jsx:14–40`; `authController.js:18–58`; `StudentProfile.jsx:149–153,197–237`. | Align validation server-side; allow recoverable save retries. Request schema validation errors also fall into generic 500 handling. |
| P2 | **Styling/navigation leftovers:** App.css unimported; Home/Navbar unmounted; Navbar links stale. `main.jsx:6`; `App.jsx:12–22`; `Navbar.jsx:26–32`. | Do not assume unused files are active UI. Assess visual effects before wiring them in. |
| P2 | **Lint fails:** four react-refresh errors at AuthContext.jsx:14,20,24,114; effect-rule errors at MentorRequests.jsx:35 and MyRequests.jsx:29; unused refreshUser at MentorVerification.jsx:22 and confirmPassword at Register.jsx:80. | Eight existing lint errors; these are tool findings, not proof that every affected page fails at runtime. |

Additional limits: no automated application test suite found; full browser/database behavior and build success remain unverified. No rate limiting, email verification, password-recovery API, or notification service was found in the inspected application. These are architecture gaps, not automatically additional assigned requirements.

## 8. Development dependencies and continuation guidance

1. **Preserve the baseline.** Existing working-tree edits and the prior Member 2 report predate this reference. Do not overwrite them or infer that a status label authorizes rewriting unrelated features.
2. **Stabilize existing contracts first.** Fix career dates, verification status, and request forwarding with their assigned owners; verify the actual UI/API/model round trip before adding dependent features.
3. **Module 1 feeds Module 2.** Member 2 profile department/skills/company/availability and Member 3 verification are inputs to search and Member 3 recommendations. User and MentorProfile currently duplicate department/skills without synchronization. Agree canonical fields and career-track vocabulary before implementing filters/scoring.
4. **Module 2 feeds Module 3.** Agree whether an Accepted MentorshipRequest authorizes Member 1 booking and Member 2 roadmap assignment; no separate mentorship relationship model exists. Avoid inventing a second request workflow.
5. **Keep Q&A separate from named requests.** Member 2 needs question/answer storage, junior ownership, verified-mentor authorization, and identity-free mentor responses. Reusing received-request population would expose identity.
6. **Define new Module 3 contracts jointly.** Member 1 owns bookings/reminders; Member 2 owns goals/semester milestones/progress; Member 3 owns ratings/reviews and broader admin views. Feedback eligibility should use an agreed session-completion state. Roadmap progress and alumni history are distinct data.
7. **Validate with controlled fixtures.** Use junior, verified/unverified mentor, unrelated user, and Admin accounts against a test database; verify ownership denials, verification transitions, request transitions, uploads, and new feature persistence. Approvals use MongoDB transactions (`adminVerificationController.js:127–173`); confirm compatible database topology. No production readiness claim is supported by this audit.

The current system has reusable authentication, profile, verification-backend, admin-review, and request foundations. Extend these contracts within the stated ownership boundaries; the proposal's missing modules are not already implemented behind the existing navigation.
