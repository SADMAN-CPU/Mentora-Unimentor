# Mentora — Member 2 Audit Report

**Audit date:** 11 December 2026 (Asia/Dhaka)  
**Scope:** Mentor search/filter, anonymous Q&A, career-goal selection, mentor-assigned semester roadmaps, and student progress tracking. Current working-tree implementations, including pre-existing uncommitted edits, were inspected. Auth, verification, profiles, and mentorship requests were checked only as integration dependencies; their full implementation is outside this audit.

## 1. Overall completion summary

**Estimated implementation completion: 15%.** Two assigned requirements are **PARTIAL** and one is **MISSING**. None is complete end to end.

| Assigned requirement | Status | Completion | Main finding |
| --- | --- | ---: | --- |
| 1. Mentor Search & Filter | PARTIAL | 20% | Authenticated verified-mentor list and profile data exist; none of the six filters is wired into Find Mentor. |
| 2. Anonymous Q&A | MISSING | 0% | No question/answer UI, API, model, or anonymity enforcement. |
| 3. Career Goal & Skill Roadmap | PARTIAL | 25% | A junior can save/read a free-text career goal; goal selection, roadmap assignment, and progress tracking are absent. |
| **Overall** | **PARTIAL** | **15%** | Equal weighting of the three assigned requirements: `(20 + 0 + 25) / 3`. |

**Scoring:** These are engineering estimates, not test coverage or an official grading rubric. Search receives 20 points for the existing directory/data foundation; filtered backend behavior (40 points) and integrated filter UI (40 points) receive zero. Q&A receives zero for each of its three subrequirements. Requirement 3 equally weights goal selection, assignment, and progress: `(75 + 0 + 0) / 3 = 25%`. Goal selection receives 75% for its existing input/read/write/auth/model flow, with selectable goals still absent. If free-text goal entry satisfies “select,” that subrequirement becomes 100%, requirement 3 becomes 33.3%, and overall becomes 17.8%.

**Status definitions:** COMPLETE = all requested behavior implemented; PARTIAL = some supporting/functional flow exists; MISSING = no feature implementation; BROKEN = implemented behavior demonstrably fails. Missing features are not labeled broken solely because they do not exist.

## 2. Verification performed and limits

- Traced relevant React routes/pages, Axios URLs/payloads, Express route mounts, controllers, Mongoose schemas, JWT middleware, role checks, and verification integration.
- Executed the actual controllers with database methods replaced **in memory**: supplying all six filter parameters produced exactly the same database query as supplying none; goal updates used the authenticated student's ID, trimmed values, and excluded injected identity/verification fields; non-juniors received 403 and non-string goals received 400. Blank goals were accepted.
- Exercised JWT middleware with a temporary in-memory key and mocked user lookup: missing token received 401; a valid token supplied the current user to the profile reader. Instantiated the actual Mongoose schema: no `careerTrack` field exists, and reversed availability times passed schema validation.
- Parsed eight relevant frontend integration files successfully without generating build output. No test files were found in the inspected feature directories; `server/package.json:9` has only a failing placeholder test script.
- **No live MongoDB, authenticated browser flow, or production deployment was exercised.** Persistence calls and schema compatibility were inspected; database durability and real HTTP integration remain unverified. No server, migrations, seed scripts, installations, or database writes were run. Only this report was created.

## 3. Module 2 status — 10% of assigned scope

### Mentor search and filter — PARTIAL, 20%

The junior-only `/find-mentor` page fetches `GET /api/mentorship-requests/mentors` and displays a name/department dropdown. JWT protection is mounted on the backend; the controller queries verified users in the three mentor roles. This is a directory and request-entry flow, not an implemented filtered search.

**Evidence:** `client/src/App.jsx:57–70`; `client/src/pages/FindMentor.jsx:16–35,94–109`; `server/server.js:21`; `server/routes/mentorshipRequestRoutes.js:18–22`; `server/controllers/mentorshipRequestController.js:18–29`.

| Required filter | Existing data/functionality | Missing work |
| --- | --- | --- |
| Department | `User.department` and `MentorProfile.department`; department shown in dropdown. | Choose authoritative department source; implement input and query filtering. |
| Skills | Mentor profile stores/edits `skills`; User also has a separate skills array. | Join mentor profile data; implement skill matching and UI. |
| Company | Mentor profile stores/edits `company`. | Include it in search data; implement filter and UI. |
| Career track | Free-text `expertise` exists; no explicit `careerTrack` or documented mapping. | Define track values or an explicit expertise mapping; connect storage, query, and UI. |
| Mentor type | User role distinguishes Senior Student, Alumni, Industry Expert. | Add user-selectable type filtering; current query always includes all three. |
| Availability | Profile stores weekly day/start/end; editor exposes one slot. | Define day/time matching and timezone; validate slots; connect query and UI. |

**All six filter behaviors are MISSING in Find Mentor**, despite supporting data. `getMentors` never reads `req.query` and never joins `MentorProfile`; consequently saved profile company, expertise, availability, and mentor skills are absent from the directory response. The separate User department/skills can diverge from the mentor profile.

**Data evidence:** `server/models/User.js:24–54`; `server/models/MentorProfile.js:58–119`; `server/controllers/mentorController.js:79–88,153–198`; `client/src/pages/MentorProfile.jsx:262–305`.

`AlumniJourneys` has a working source-level client-side substring search over names, departments, companies, expertise, and journey entries (`client/src/pages/AlumniJourneys.jsx:73–92`). It covers only the returned alumni journey dataset, capped at 100 and not restricted to verified alumni (`server/controllers/mentorController.js:232–255`). It does not fulfill the six-filter mentor search requirement or constitute a skill roadmap. Preserve this separate feature.

### Anonymous Q&A — MISSING, 0%

| Subrequirement | Status / completion | Existing implementation and remaining work |
| --- | --- | --- |
| Juniors post anonymous questions | MISSING / 0% | Existing authentication can be reused. Add question storage, junior-only creation/list/detail APIs, and posting UI. |
| Verified mentors view and answer | MISSING / 0% | Existing role/verification fields can be reused. Add mentor-facing read/answer APIs and UI; enforce role and current verification server-side. |
| Student identity hidden from mentors | MISSING / 0% | No Q&A response contract exists. Keep author ownership private; omit identifying fields and author references from every mentor-visible response. |

**Absence evidence:** The complete client route registry (`client/src/App.jsx:12–22,38–132`) and backend mounts (`server/server.js:6–21`) contain no Q&A flow. The inspected `server/models` contains only User, MentorProfile, MentorshipRequest, and Verification; targeted searches in frontend source and backend routes/controllers/models found no question/answer implementation.

Do not reuse the request inbox as anonymous Q&A: it intentionally populates student name/email/department (`server/controllers/mentorshipRequestController.js:161–165`) and displays them (`client/src/pages/MentorRequests.jsx:116–127`). This is **not evidence of an existing Q&A leak**; it is an incompatible response contract for a future anonymous feature.

## 4. Module 3 status — 25% of assigned scope

| Subrequirement | Status / completion | Existing implementation | Missing functionality / evidence |
| --- | --- | --- | --- |
| Students select career goals | PARTIAL / 75% | Junior profile loads and saves `careerGoal` through authenticated GET/PUT `/api/auth/me`; model stores a trimmed string and controller restricts updates to the logged-in junior. | Free-text input only; no selectable goal options/catalog. `client/src/pages/StudentProfile.jsx:37–62,125–129,216–222`; `server/routes/authRoutes.js:24–27`; `server/controllers/profileController.js:13–55`; `server/models/User.js:50–54`. |
| Mentors assign semester-wise skill roadmaps | MISSING / 0% | Accepted mentorship requests can supply an existing relationship reference. | No roadmap model, semester/milestone structure, assignment API/editor, or relationship-scoped authorization. Route/model inventory above; `server/models/MentorshipRequest.js:6–48`; acceptance only changes request status at `server/controllers/mentorshipRequestController.js:198–211`. |
| Students track roadmap progress | MISSING / 0% | No progress-specific implementation. | Add persistent per-student milestone completion, authorized read/update APIs, semester progress display, and reload persistence. Neither User nor MentorProfile nor MentorshipRequest defines roadmap/progress records. |

`goalStatement` in mentorship requests is separate from `User.careerGoal`; the request form does not load/synchronize it (`client/src/pages/FindMentor.jsx:9,45–51`; `server/models/MentorshipRequest.js:25–30`). Neither field is connected to a roadmap. Alumni career history stores past stages, organizations, and roles—not assigned semester skills (`server/models/MentorProfile.js:8–55`).

## 5. Missing/broken functionality

1. **Missing:** All six integrated mentor filters; the present endpoint silently ignores filter parameters.
2. **Missing:** Entire anonymous Q&A feature, including API-level identity protection.
3. **Missing:** Selectable goals, semester roadmap assignment, student progress storage/UI, and their ownership checks.
4. **Broken recovery in existing goal UI:** Any save error sets `error`, which hides the form and leaves only a login action; a recoverable validation/server error cannot be corrected/retried on that page without navigation/reload (`StudentProfile.jsx:149–153,197–198,231–237`). Source-confirmed; not browser-tested.
5. **Availability dependency defects:** The profile editor reads only slot zero and saves a one-element replacement array, so editing a profile containing several API-created slots discards the others (`MentorProfile.jsx:142–152,268–274`). The schema permits reversed/invalid time strings (`server/models/MentorProfile.js:95–118`); reversed times were reproduced in memory. These affect reliability of future availability filtering.

## 6. Exact remaining tasks in priority order

1. **P0 — Agree shared contracts:** Reuse current roles and `User.verified`; choose canonical mentor department/skills, define career-track values, and define availability day/time/timezone semantics. Agree how an accepted mentorship authorizes roadmap assignment. Do not rebuild authentication, verification, or request management.
2. **P1 — Finish mentor search:** Join User and MentorProfile; validate and apply all six filters, including combinations; return an explicit display-field projection. Add filter controls/results/reset behavior to Find Mentor while preserving request submission and mentor IDs. Verify each filter and combined queries with distinct fixtures; invalid criteria must not silently behave as unfiltered requests.
3. **P1 — Implement anonymous Q&A:** Add question/answer persistence, junior creation and own-question reads, verified-mentor reads/answers, and both UIs. Use explicit mentor-facing response fields with no author ID/name/email/profile link. Verify anonymous/unverified/wrong-role access denial and identity omission on create, list, detail, and answer responses.
4. **P1 — Finish goal selection:** Add selectable career goals using the agreed vocabulary, preserving existing saved free text through an explicit compatibility policy. Connect selection to current profile API/schema and the future roadmap; repair save-error retry behavior. Verify save and reload.
5. **P1 — Implement roadmap assignment:** Store student, assigning mentor, goal reference/snapshot, semester groups, and skill milestones. Add assignment/edit/read APIs and mentor UI; enforce the agreed mentor–student relationship. Verify another mentor cannot change the assignment.
6. **P1 — Implement progress tracking:** Persist completion per assigned milestone; add student update/read APIs and semester progress UI. Verify only the assigned student can update progress, unauthorized students cannot read it, and completion survives reload.
7. **P2 — Verify the integrated flows:** Coordinate availability validation/multiple-slot preservation with the profile owner. Run database-backed API and browser acceptance checks for filtering, Q&A privacy, goal selection, assignment, and progress. Add focused regression tests; no live end-to-end sign-off is justified yet.

## 7. Files requiring changes

These are recommendations for later implementation; **none were changed by this audit**.

| Existing files | Required change |
| --- | --- |
| `client/src/pages/FindMentor.jsx`; `server/controllers/mentorshipRequestController.js` (`getMentors`); `server/routes/mentorshipRequestRoutes.js` | Filter UI/query contract and directory query/profile integration. Preserve unrelated request lifecycle behavior. |
| `server/models/MentorProfile.js`; `server/controllers/mentorController.js`; `client/src/pages/MentorProfile.jsx` | Coordinate career-track representation, consistent search data, availability validation, and preservation of multiple slots with profile owner. |
| `client/src/pages/StudentProfile.jsx`; `server/controllers/profileController.js`; `server/models/User.js` | Goal selection/validation compatibility and recoverable save errors. Extend existing profile flow. |
| `client/src/App.jsx`; `client/src/pages/Dashboard.jsx`; `server/server.js` | Mount new Q&A/roadmap pages, navigation, and API routers. |
| `client/src/api/axiosClient.js` | Reuse existing bearer-token integration. Its hardcoded `http://localhost:5050/api` (`:4–13`) needs environment-aware configuration if deployed beyond local development; deployment was not assessed. |
| **New feature files needed later** | Dedicated Q&A and roadmap models/controllers/routes; junior/mentor Q&A pages; mentor roadmap editor and student progress page; focused tests. Names should follow existing project conventions. No such files were created here. |

## 8. Dependencies / blockers

- **Authentication/profile/verification owner:** Existing JWT middleware loads the current database user (`server/middleware/authMiddleware.js:18–34`); UI guards support role/verification (`client/src/components/ProtectedRoute.jsx:26–35`). Admin approval sets `User.verified` (`server/controllers/adminVerificationController.js:154–170`). Reuse these foundations; new APIs still require explicit feature-level authorization. Coordinate shared profile changes instead of duplicating the owner's work.
- **Mentorship-request owner:** Accepted requests already store student and mentor references. Agree whether `status: Accepted` is the authoritative assignment relationship. Reuse it if approved; do not implement a second request/acceptance workflow.
- **Sessions/feedback owner:** No session booking, feedback, or reporting implementation is required to begin these Member 2 features. Coordinate availability semantics if sessions consume the same schedule; do not expand this work into booking or feedback.
- **Ownership uncertainty:** The supplied brief identifies only Member 2's assignments. Member 1 versus Member 3 ownership of shared features cannot be established from this evidence; dependencies are listed by feature owner rather than invented member assignments.
- **Validation environment:** A running API/MongoDB and test junior, verified mentor, unverified mentor, and unrelated user accounts are needed for end-to-end acceptance. Startup depends on `MONGO_URL` (`server/config/db.js:5`) and authentication on `JWT_SECRET` (`server/middleware/authMiddleware.js:18–21`). Availability/configuration was not tested; secrets were not inspected.

**Scope boundary:** These percentages describe the implementation present in the repository for the supplied responsibilities, not who authored it. Existing request management, alumni journeys, authentication, verification, session handling, and feedback are excluded from the completion score except where they directly support an assigned requirement.
