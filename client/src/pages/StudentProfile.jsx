
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axiosClient from "../api/axiosClient";

const CAREER_GOAL_OPTIONS = [
  "Become a Software Engineer",
  "Become a Web Developer",
  "Become a Mobile App Developer",
  "Become a Data Scientist",
  "Become a Data Analyst",
  "Become an AI / Machine Learning Engineer",
  "Become a Cybersecurity Specialist",
  "Become a Cloud Engineer",
  "Become a UI / UX Designer",
  "Become a Product Manager",
  "Become a Business Analyst",
  "Become an Entrepreneur"
];

const CUSTOM_GOAL_VALUE = "__custom__";

function StudentProfile() {
  const navigate = useNavigate();

  const [skills, setSkills] = useState("");
  const [interests, setInterests] = useState("");
  const [careerGoalChoice, setCareerGoalChoice] = useState("");
  const [customCareerGoal, setCustomCareerGoal] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchProfile = async () => {
      if (!sessionStorage.getItem("mentora_token")) {
        navigate("/login", { replace: true });
        return;
      }

      try {
        const response = await axiosClient.get("/auth/me");

        if (!active) return;

        const user = response.data.user;

        if (user.role !== "Junior Student") {
          navigate("/dashboard", { replace: true });
          return;
        }

        setSkills(
          Array.isArray(user.skills) ? user.skills.join(", ") : ""
        );

        setInterests(
          Array.isArray(user.interests)
            ? user.interests.join(", ")
            : ""
        );

        const savedGoal = user.careerGoal || "";

        if (CAREER_GOAL_OPTIONS.includes(savedGoal)) {
          setCareerGoalChoice(savedGoal);
        } else if (savedGoal) {
          setCareerGoalChoice(CUSTOM_GOAL_VALUE);
          setCustomCareerGoal(savedGoal);
        }
      } catch (err) {
        if (!active) return;

        if (err.response?.status === 401) {
          sessionStorage.removeItem("mentora_token");
          navigate("/login", { replace: true });
          return;
        }

        setError(
          err.response?.data?.message ||
          "Unable to load student profile."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProfile();

    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    const careerGoal =
      careerGoalChoice === CUSTOM_GOAL_VALUE
        ? customCareerGoal.trim()
        : careerGoalChoice.trim();

    if (!careerGoal) {
      setError("Please select or enter your career goal.");
      return;
    }

    if (careerGoal.length > 150) {
      setError("Career goal must be 150 characters or fewer.");
      return;
    }

    setSaving(true);

    const skillsArray = skills
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    const interestsArray = interests
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    try {
      const response = await axiosClient.put("/auth/me", {
        skills: skillsArray,
        interests: interestsArray,
        careerGoal
      });

      setMessage(
        response.data.message || "Profile updated successfully!"
      );
    } catch (err) {
      if (err.response?.status === 401) {
        sessionStorage.removeItem("mentora_token");
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.message ||
        "Failed to update profile. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="loading-message">Loading student profile...</p>;
  }

  return (
    <div className="auth-card">
      <h1>Mentora</h1>
      <h2>Student Profile</h2>

      <p>Update your skills, interests and career goal.</p>

      {message && (
        <p style={{ color: "green" }}>{message}</p>
      )}

      {error && <p className="error">{error}</p>}

      <form onSubmit={handleSubmit}>
        <label htmlFor="student-skills">Skills</label>
        <input
          id="student-skills"
          value={skills}
          onChange={(e) => setSkills(e.target.value)}
          placeholder="JavaScript, React, Python"
        />

        <label htmlFor="student-interests">Interests</label>
        <input
          id="student-interests"
          value={interests}
          onChange={(e) => setInterests(e.target.value)}
          placeholder="Web Development, AI"
        />

        <label htmlFor="career-goal">Career Goal</label>

        <select
          id="career-goal"
          value={careerGoalChoice}
          onChange={(e) => setCareerGoalChoice(e.target.value)}
          required
        >
          <option value="">Select your career goal</option>

          {CAREER_GOAL_OPTIONS.map((goal) => (
            <option key={goal} value={goal}>
              {goal}
            </option>
          ))}

          <option value={CUSTOM_GOAL_VALUE}>
            Other / Write my own goal
          </option>
        </select>

        {careerGoalChoice === CUSTOM_GOAL_VALUE && (
          <>
            <label htmlFor="custom-career-goal">
              Your Career Goal
            </label>

            <input
              id="custom-career-goal"
              value={customCareerGoal}
              onChange={(e) =>
                setCustomCareerGoal(e.target.value)
              }
              placeholder="Become a Robotics Engineer"
              maxLength={150}
              required
            />
          </>
        )}

        <button type="submit" disabled={saving}>
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </form>

      <p>
        <Link to="/dashboard">Back to Dashboard</Link>
      </p>
    </div>
  );
}

export default StudentProfile;
