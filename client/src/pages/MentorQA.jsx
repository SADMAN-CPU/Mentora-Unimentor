
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../api/axiosClient";

function MentorQA() {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});

  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchOpenQuestions = useCallback(async () => {
    try {
      const response = await axiosClient.get(
        "/anonymous-qa/open"
      );

      setQuestions(response.data.questions || []);
      setError("");

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load anonymous questions."
      );

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => fetchOpenQuestions());
  }, [fetchOpenQuestions]);

  const handleAnswer = async (event, questionId) => {
    event.preventDefault();

    setError("");
    setMessage("");

    const answer = (answers[questionId] || "").trim();

    if (answer.length < 5 || answer.length > 2000) {
      setError(
        "Answer must be between 5 and 2000 characters."
      );
      return;
    }

    setSavingId(questionId);

    try {
      const response = await axiosClient.put(
        `/anonymous-qa/${questionId}/answer`,
        { answer }
      );

      setMessage(
        response.data.message ||
        "Answer submitted successfully."
      );

      setAnswers((previous) => {
        const next = { ...previous };
        delete next[questionId];
        return next;
      });

      await fetchOpenQuestions();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to submit your answer. Please try again."
      );

    } finally {
      setSavingId("");
    }
  };

  return (
    <main className="auth-card wide">

      <h1>Mentor Q&amp;A</h1>

      <h2>Anonymous Student Questions</h2>

      <p className="hint">
        Student identity is hidden.
        You can see the question and category only.
      </p>

      {message && (
        <p style={{ color: "green" }} role="status">
          {message}
        </p>
      )}

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <p className="loading-message">
          Loading questions...
        </p>
      ) : questions.length === 0 ? (
        <p>
          There are no unanswered questions right now.
        </p>
      ) : (
        questions.map((item) => (
          <article
            key={item._id}
            style={{
              border: "1px solid #dbe3ef",
              borderRadius: "8px",
              padding: "16px",
              marginBottom: "14px"
            }}
          >

            <p>
              <strong>Category:</strong> {item.category}
            </p>

            <p>
              <strong>Question:</strong> {item.question}
            </p>

            <small>
              Posted: {new Date(
                item.createdAt
              ).toLocaleString()}
            </small>

            <form
              onSubmit={(event) =>
                handleAnswer(event, item._id)
              }
            >

              <label htmlFor={`answer-${item._id}`}>
                Your Answer
              </label>

              <textarea
                id={`answer-${item._id}`}
                rows={4}
                value={answers[item._id] || ""}
                onChange={(event) =>
                  setAnswers((previous) => ({
                    ...previous,
                    [item._id]: event.target.value
                  }))
                }
                placeholder="Write a helpful answer..."
                maxLength={2000}
                required
              />

              <button
                type="submit"
                disabled={savingId === item._id}
              >
                {savingId === item._id
                  ? "Submitting..."
                  : "Submit Answer"}
              </button>

            </form>

          </article>
        ))
      )}

      <p>
        <Link to="/dashboard">
          Back to Dashboard
        </Link>
      </p>

    </main>
  );
}

export default MentorQA;
