import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../api/axiosClient";

function MentorRequests() {
  const [requests, setRequests] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [selectedMentors, setSelectedMentors] = useState({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchData = useCallback((signal) => {
    return Promise.all([
      axiosClient.get("/mentorship-requests/received", { signal }),
      axiosClient.get("/mentorship-requests/mentors", { signal })
    ]).then(([requestResponse, mentorResponse]) => {
      if (signal?.aborted) return;
      setRequests(requestResponse.data.requests || []);
      setMentors(mentorResponse.data.mentors || []);
    }).catch((err) => {
      if (signal?.aborted) return;
      setError(
        err.response?.data?.message ||
        "Unable to load mentorship requests."
      );
    }).finally(() => {
      if (!signal?.aborted) setLoading(false);
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchData(controller.signal);
    return () => controller.abort();
  }, [fetchData]);

  const handleAction = async (id, action) => {
    setError("");
    setMessage("");

    try {
      const response = await axiosClient.put(
        `/mentorship-requests/${id}/${action}`
      );

      setMessage(response.data.message);

      await fetchData();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Action failed."
      );
    }
  };

  const handleSuggest = async (id) => {
    const suggestedMentor = selectedMentors[id];

    if (!suggestedMentor) {
      setError("Please select another mentor.");
      return;
    }

    setError("");
    setMessage("");

    try {
      const response = await axiosClient.put(
        `/mentorship-requests/${id}/suggest`,
        { suggestedMentor }
      );

      setMessage(response.data.message);

      await fetchData();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to suggest mentor."
      );
    }
  };

  if (loading) {
    return <p className="loading-message">Loading requests...</p>;
  }

  return (
    <div className="auth-card">
      <h1>Mentor Dashboard</h1>
      <h2>Incoming Mentorship Requests</h2>

      {message && (
        <p style={{ color: "green" }}>{message}</p>
      )}

      {error && <p className="error">{error}</p>}

      {requests.length === 0 ? (
        <p>No mentorship requests received.</p>
      ) : (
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
              Student: {request.junior?.name}
            </h3>

            <p>
              <strong>Email:</strong>{" "}
              {request.junior?.email}
            </p>

            <p>
              <strong>Department:</strong>{" "}
              {request.junior?.department}
            </p>

            <p>
              <strong>Reason:</strong> {request.reason}
            </p>

            <p>
              <strong>Goal:</strong> {request.goalStatement}
            </p>

            <p>
              <strong>Status:</strong> {request.status}
            </p>

            {request.status === "Pending" && (
              <>
                <button
                  onClick={() =>
                    handleAction(request._id, "accept")
                  }
                >
                  Accept
                </button>

                <button
                  onClick={() =>
                    handleAction(request._id, "decline")
                  }
                >
                  Decline
                </button>

                <hr />

                <label>Suggest Another Mentor</label>

                <select
                  value={selectedMentors[request._id] || ""}
                  onChange={(e) =>
                    setSelectedMentors((prev) => ({
                      ...prev,
                      [request._id]: e.target.value
                    }))
                  }
                >
                  <option value="">Choose another mentor</option>

                  {mentors
                    .filter((mentor) =>
                      mentor._id !== request.mentor
                    )
                    .map((mentor) => (
                      <option
                        key={mentor._id}
                        value={mentor._id}
                      >
                        {mentor.name} - {mentor.department}
                      </option>
                    ))}
                </select>

                <button
                  onClick={() => handleSuggest(request._id)}
                >
                  Suggest Mentor
                </button>
              </>
            )}
          </div>
        ))
      )}

      <Link to="/dashboard">Back to Dashboard</Link>
    </div>
  );
}

export default MentorRequests;