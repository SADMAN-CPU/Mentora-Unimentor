
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../api/axiosClient";

const CATEGORIES = [
  "Academic",
  "Career",
  "Personal",
  "Other"
];

function AnonymousQA() {
  const [question, setQuestion] = useState("");
  const [category, setCategory] = useState("Academic");
  const [questions, setQuestions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchMyQuestions = useCallback(async () => {
    try {
      const response = await axiosClient.get(
        "/anonymous-qa/mine"
      );

      setQuestions(response.data.questions || []);
      setError("");

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load your anonymous questions."
      );

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => fetchMyQuestions());
  }, [fetchMyQuestions]);

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    const trimmedQuestion = question.trim();

    if (
      trimmedQuestion.length < 10 ||
      trimmedQuestion.length > 2000
    ) {
      setError(
        "Your question must be between 10 and 2000 characters."
      );
      return;
    }

    setSubmitting(true);

    try {
      const response = await axiosClient.post(
        "/anonymous-qa",
        {
          question: trimmedQuestion,
          category
        }
      );

      setMessage(
        response.data.message ||
        "Question posted anonymously."
      );

      setQuestion("");
      setCategory("Academic");

      await fetchMyQuestions();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to post your question. Please try again."
      );

    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-card wide">

      <h1>Anonymous Q&amp;A</h1>

      <h2>Ask a Verified Mentor</h2>

      <p className="hint">
        Your name and email are kept private from mentors.
        Only your question and category are shown to verified mentors.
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

      <form onSubmit={handleSubmit}>

        <label htmlFor="qa-category">
          Question Category
        </label>

        <select
          id="qa-category"
          value={category}
          onChange={(event) =>
            setCategory(event.target.value)
          }
        >
          {CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <label htmlFor="qa-question">
          Your Question
        </label>

        <textarea
          id="qa-question"
          rows={5}
          value={question}
          onChange={(event) =>
            setQuestion(event.target.value)
          }
          placeholder="Describe the academic or career issue you need help with..."
          maxLength={2000}
          required
        />

        <small>
          {question.length}/2000 characters (minimum 10)
        </small>

        <button
          type="submit"
          disabled={submitting}
        >
          {submitting
            ? "Posting..."
            : "Post Anonymously"}
        </button>

      </form>

      <hr />

      <h2>My Questions &amp; Answers</h2>

      {loading ? (
        <p className="loading-message">
          Loading your questions...
        </p>
      ) : questions.length === 0 ? (
        <p>
          You have not posted any questions yet.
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
              <strong>Your question:</strong> {item.question}
            </p>

            <p>
              <strong>Status:</strong>{" "}
              {item.status === "Answered"
                ? "Answered"
                : "Waiting for a mentor"}
            </p>

            {item.answer ? (
              <div
                style={{
                  background: "#f0fdf4",
                  padding: "12px",
                  borderRadius: "6px"
                }}
              >
                <strong>Mentor's Answer</strong>

                <p>{item.answer.text}</p>

                {item.answer.answeredAt && (
                  <small>
                    {new Date(
                      item.answer.answeredAt
                    ).toLocaleString()}
                  </small>
                )}
              </div>
            ) : (
              <p className="hint">
                A verified mentor has not answered yet.
              </p>
            )}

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

export default AnonymousQA;
