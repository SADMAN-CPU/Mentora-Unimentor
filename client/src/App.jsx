
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import { MENTOR_ROLES } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import Register from "./pages/Register";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import StudentProfile from "./pages/StudentProfile";
import MentorProfile from "./pages/MentorProfile";
import FindMentor from "./pages/FindMentor";
import MyRequests from "./pages/MyRequests";
import MentorRequests from "./pages/MentorRequests";
import AlumniJourneys from "./pages/AlumniJourneys";
import AdminVerification from "./pages/AdminVerification";
import MentorVerification from "./pages/MentorVerification";
import MentorRoadmaps from "./pages/MentorRoadmaps";
import StudentRoadmap from "./pages/StudentRoadmap";

import AnonymousQA from "./pages/AnonymousQA";
import MentorQA from "./pages/MentorQA";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        <Route
          path="/"
          element={<Navigate to="/register" replace />}
        />

        {/* Public Routes */}
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Authenticated Users */}
        <Route element={<ProtectedRoute />}>
          <Route
            path="/dashboard"
            element={<Dashboard />}
          />

          <Route
            path="/alumni"
            element={<AlumniJourneys />}
          />
        </Route>

        {/* Junior Student */}
        <Route
          element={
            <ProtectedRoute allowedRoles={["Junior Student"]} />
          }
        >
          <Route
            path="/student-profile"
            element={<StudentProfile />}
          />

          <Route
            path="/find-mentor"
            element={<FindMentor />}
          />

          <Route
            path="/my-requests"
            element={<MyRequests />}
          />

          <Route
            path="/anonymous-qa"
            element={<AnonymousQA />}
          />
          <Route path="/my-roadmap" element={<StudentRoadmap />} />
        </Route>

        {/* Mentor Routes */}
        <Route
          element={
            <ProtectedRoute allowedRoles={MENTOR_ROLES} />
          }
        >
          <Route
            path="/mentor-profile"
            element={<MentorProfile />}
          />

          <Route
            path="/mentor-verification"
            element={<MentorVerification />}
          />
        </Route>

        {/* Verified Mentor Only */}
        <Route
          element={
            <ProtectedRoute
              allowedRoles={MENTOR_ROLES}
              requireVerified
            />
          }
        >
          <Route
            path="/mentor-requests"
            element={<MentorRequests />}
          />

          <Route
            path="/mentor-qa"
            element={<MentorQA />}
          />
          <Route path="/mentor-roadmaps" element={<MentorRoadmaps />} />
        </Route>

        {/* Admin */}
        <Route
          element={
            <ProtectedRoute allowedRoles={["Admin"]} />
          }
        >
          <Route
            path="/admin/verifications"
            element={<AdminVerification />}
          />
        </Route>

        {/* Unknown Routes */}
        <Route
          path="*"
          element={<Navigate to="/dashboard" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
