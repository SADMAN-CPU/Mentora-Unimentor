
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axiosClient from "../api/axiosClient";

function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      const token = sessionStorage.getItem("mentora_token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await axiosClient.get("/auth/me");
        setUser(response.data.user);

      } catch (err) {
        console.error("Dashboard Error:", err);

        sessionStorage.removeItem("mentora_token");
        setError("Unable to load profile. Please login again.");
      }
    };

    fetchProfile();
  }, [navigate]);

  const handleLogout = () => {
    sessionStorage.removeItem("mentora_token");
    navigate("/login", { replace: true });
  };

  if (error) {
    return (
      <div className="auth-card">
        <p className="error">{error}</p>

        <button type="button" onClick={handleLogout}>
          Go to Login
        </button>
      </div>
    );
  }

  if (!user) {
    return (
      <p className="loading-message">
        Loading profile...
      </p>
    );
  }

  const isJuniorStudent = user.role === "Junior Student";

  const isMentor = [
    "Senior Student",
    "Alumni",
    "Industry Expert"
  ].includes(user.role);

  const isAdmin = user.role === "Admin";

  return (
    <div className="auth-card">

      <h1>Mentora Dashboard</h1>

      <h2>Welcome, {user.name}!</h2>

      <p>
        <strong>Email:</strong> {user.email}
      </p>

      <p>
        <strong>Role:</strong> {user.role}
      </p>

      <p>
        <strong>Department:</strong>{" "}
        {user.department || "Not provided"}
      </p>

      {/* Mentor Verification Status */}
      {isMentor && (
        <p>
          <strong>Verification:</strong>{" "}
          {user.verified ? "Verified" : "Not Verified"}
        </p>
      )}

      {/* Junior Student Dashboard */}
      {isJuniorStudent && (
        <>
          <h3>Mentee Dashboard</h3>

          <button
            type="button"
            onClick={() => navigate("/student-profile")}
          >
            Edit Student Profile
          </button>

          <button
            type="button"
            onClick={() => navigate("/find-mentor")}
          >
            Find Mentor
          </button>

          <button
            type="button"
            onClick={() => navigate("/my-requests")}
          >
            My Requests
          </button>

          <button
            type="button"
            onClick={() => navigate("/anonymous-qa")}
          >
            Anonymous Q&amp;A
          </button>
          <button
            type="button"
           onClick={() => navigate("/my-roadmap")}
            >
          My Skill Roadmap
           </button>
        </>

      )}


      {/* Mentor Dashboard */}
      {isMentor && (
        <>
          <h3>Mentor Dashboard</h3>

          <button
            type="button"
            onClick={() => navigate("/mentor-profile")}
          >
            Edit Mentor Profile
          </button>

          {!user.verified && (
            <>
              <p>
                Your mentor account is not verified yet.
                Please complete the verification process.
              </p>

              <button
                type="button"
                onClick={() => navigate("/mentor-verification")}
              >
                Submit Verification Document
              </button>
            </>
          )}

          {user.verified && (
            <>
              <button
                type="button"
                onClick={() => navigate("/mentor-requests")}
              >
                Incoming Requests
              </button>

              <button
                type="button"
                onClick={() => navigate("/mentor-qa")}
              >
                Answer Anonymous Questions
              </button>
              <button
            type="button"
            onClick={() => navigate("/mentor-roadmaps")}
             >
         Manage Skill Roadmaps
             </button>
            </>
          )}
        </>
      )}

      {/* Alumni Career Journeys */}
      {!isAdmin && (
        <button
          type="button"
          onClick={() => navigate("/alumni")}
        >
          Explore Alumni Career Journeys
        </button>
      )}

      {/* Admin Dashboard */}
      {isAdmin && (
        <>
          <h3>Admin Dashboard</h3>

          <button
            type="button"
            onClick={() => navigate("/admin/verifications")}
          >
            Manage Mentor Verifications
          </button>
        </>
      )}

      <button
        type="button"
        onClick={handleLogout}
      >
        Logout
      </button>

    </div>
  );
}

export default Dashboard;
