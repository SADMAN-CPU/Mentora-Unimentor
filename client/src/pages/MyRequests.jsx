
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../api/axiosClient";

function MyRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchRequests = useCallback(() =>
    axiosClient.get("/mentorship-requests/my").then(({ data }) => {
      setRequests(data.requests || []);
      setError("");
    }).catch(err => {
      setError(err.response?.data?.message || "Unable to load requests. Please try again.");
    }).finally(() => {
      setLoading(false);
    }), []);

  useEffect(() => {
    fetchRequests();

  }, [fetchRequests]);

  const acceptSuggestion = async (request) => {
    if (!request.suggestedMentor?._id) {
      return;
    }

    setMessage("");
    setError("");

    try {
      await axiosClient.post(
        "/mentorship-requests",
        {
          mentor: request.suggestedMentor._id,
          reason: request.reason,
          goalStatement: request.goalStatement
        }
      );

      setMessage(
        "New mentorship request sent to suggested mentor!"
      );

      await fetchRequests();

    } catch (err) {
      console.error("Accept Suggestion Error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to send new request."
      );
    }
  };

  if (loading) {
    return (
      <p className="loading-message">
        Loading requests...
      </p>
    );
  }

  return (
    <div className="auth-card">
      <h1>My Mentorship Requests</h1>

      {message && (
        <p style={{ color: "green" }}>
          {message}
        </p>
      )}

      {error && (
        <div>
          <p className="error">{error}</p>

          <button
            type="button"
            className="btn btn-outline"
            onClick={() => { setLoading(true); fetchRequests(); }}
          >
            Retry
          </button>
        </div>
      )}

      {!error && requests.length === 0 && (
        <p>
          You have not sent any mentorship requests.
        </p>
      )}

      {!error && requests.length > 0 && (
        requests.map((request) => (
          <div
            key={request._id}
            style={{
              border: "1px solid #ddd",
              padding: "15px",
              borderRadius: "8px",
              marginBottom: "15px"
            }}
          >
            <h3>
              Mentor: {request.mentor?.name || "Unknown"}
            </h3>

            <p>
              <strong>Reason:</strong>{" "}
              {request.reason}
            </p>

            <p>
              <strong>Goal:</strong>{" "}
              {request.goalStatement}
            </p>

            <p>
              <strong>Status:</strong>{" "}
              {request.status}
            </p>

            {request.status === "Suggested" &&
              request.suggestedMentor && (
                <>
                  <p>
                    <strong>Suggested Mentor:</strong>{" "}
                    {request.suggestedMentor.name}
                  </p>

                  <p>
                    {request.suggestedMentor.email}
                  </p>

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => acceptSuggestion(request)}
                  >
                    Send Request to Suggested Mentor
                  </button>
                </>
              )}

            <small>
              Sent:{" "}
              {new Date(request.createdAt).toLocaleDateString()}
            </small>

            {request.status === "Accepted" && (
              <p><Link to="/book-session">Book a Session</Link></p>
            )}
          </div>
        ))
      )}

      <p>
        <Link to="/find-mentor">
          Find Another Mentor
        </Link>
      </p>

      <Link to="/dashboard">
        Back to Dashboard
      </Link>
    </div>
  );
}

export default MyRequests;
