import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axiosClient from "../api/axiosClient";

function Dashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchProfile = async () => {
      const token = sessionStorage.getItem("mentora_token");

      if (!token) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await axiosClient.get("/auth/me");

        if (active) {
          setUser(response.data.user);
        }
      } catch (err) {
        console.error("Dashboard Error:", err);

        if (!active) return;

        if (err.response?.status === 401) {
          sessionStorage.removeItem("mentora_token");
          navigate("/login", { replace: true });
          return;
        }

        setError(
          err.response?.data?.message ||
          "Unable to load profile. Please try again."
        );
      }
    };

    fetchProfile();

    return () => {
      active = false;
    };
  }, [navigate]);

  const handleLogout = () => {
    sessionStorage.removeItem("mentora_token");
    navigate("/login", { replace: true });
  };

  if (error) {
    return (
      <div className="auth-card">
        <p className="error">{error}</p>

        <button
          type="button"
          className="btn btn-primary"
          onClick={handleLogout}
        >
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
    <div className="auth-card wide dashboard">
      <header className="dashboard-header">
        <h1>Mentora Dashboard</h1>
        <h2>Welcome, {user.name}!</h2>
      </header>

      <dl className="details">
        <dt>Email</dt>
        <dd>{user.email}</dd>

        <dt>Role</dt>
        <dd>{user.role}</dd>

        <dt>Department</dt>
        <dd>{user.department || "Not provided"}</dd>

        {isMentor && (
          <>
            <dt>Verification</dt>
            <dd>
              <span className={user.verified ? "badge badge-verified" : "badge badge-pending"}>
                {user.verified ? "Verified" : "Not Verified"}
              </span>
            </dd>
          </>
        )}
      </dl>

      {/* ==============================
          JUNIOR STUDENT DASHBOARD
      ============================== */}
      {isJuniorStudent && (
        <>
          <section className="card">
            <h3>Mentee Dashboard</h3>
            <div className="actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate("/student-profile")}
              >
                Edit Student Profile
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={() => navigate("/find-mentor")}
              >
                Find Mentor
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={() => navigate("/my-requests")}
              >
                My Requests
              </button>
            </div>
          </section>

          <section className="card">
            <h3>Session Booking</h3>
            <div className="actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate("/book-session")}
              >
                Book a Session
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={() => navigate("/my-sessions")}
              >
                My Sessions
              </button>
            </div>
          </section>
        </>
      )}

      {/* ==============================
          MENTOR DASHBOARD
      ============================== */}
      {isMentor && (
        <section className="card">
          <h3>Mentor Dashboard</h3>

          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate("/mentor-profile")}
            >
              Edit Mentor Profile
            </button>
          </div>

          {/* UNVERIFIED MENTOR */}
          {!user.verified && (
            <>
              <p className="hint">
                Your mentor account is not verified yet.
                Please complete the verification process.
              </p>

              <div className="actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate("/mentor-verification")}
                >
                  Submit Verification Document
                </button>
              </div>
            </>
          )}

          {/* VERIFIED MENTOR */}
          {user.verified && (
            <>
              <div className="actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => navigate("/mentor-requests")}
                >
                  Incoming Requests
                </button>
              </div>

              <h3>Session Management</h3>

              <div className="actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate("/mentor-availability")}
                >
                  Manage Availability
                </button>

                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => navigate("/mentor-sessions")}
                >
                  Manage My Bookings
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {/* ==============================
          ADMIN DASHBOARD
      ============================== */}
      {isAdmin && (
        <section className="card">
          <h3>Admin Dashboard</h3>

          <div className="actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate("/admin/verifications")}
            >
              Manage Mentor Verifications
            </button>
          </div>
        </section>
      )}

      {/* ==============================
          SHARED ACTIONS
      ============================== */}
      <section className="card">
        <h3>More</h3>
        <div className="actions">
          {!isAdmin && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate("/alumni")}
            >
              Explore Alumni Career Journeys
            </button>
          )}

          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;