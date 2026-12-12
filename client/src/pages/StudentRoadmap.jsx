import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../api/axiosClient";

function StudentRoadmap() {
    const [roadmaps, setRoadmaps] = useState([]);

    const [loading, setLoading] = useState(true);
    const [savingId, setSavingId] = useState("");

    const [error, setError] = useState("");
    const [loadError, setLoadError] = useState("");
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [failedUpdate, setFailedUpdate] = useState(null);
    const [message, setMessage] = useState("");

    // Fetch student's roadmaps.
    useEffect(() => {
        let ignore = false;

        axiosClient
            .get("/skill-roadmaps/my")
            .then(response => {
                if (!Array.isArray(response.data.roadmaps)) {
                    throw new Error("Invalid roadmap response.");
                }
                if (!ignore) {
                    setRoadmaps(response.data.roadmaps);
                    setLoadError("");
                }
            })
            .catch(err => {
                if (!ignore) {
                    setLoadError(
                        err.response?.data?.message ||
                        "Unable to load your roadmaps."
                    );
                }
            })
            .finally(() => {
                if (!ignore) {
                    setLoading(false);
                }
            });

        return () => {
            ignore = true;
        };
    }, [loadAttempt]);

    const retryLoad = () => {
        setLoading(true);
        setLoadError("");
        setLoadAttempt(attempt => attempt + 1);
    };

    // Calculate progress.
    const calculateProgress = semesters => {
        const milestones = semesters.flatMap(
            semester => semester.milestones || []
        );

        const total = milestones.length;

        const completed = milestones.filter(
            item => item.completed
        ).length;

        return {
            total,
            completed,
            percentage: total
                ? Math.round((completed / total) * 100)
                : 0
        };
    };

    // Update milestone completion.
    const updateProgress = async (
        roadmapId,
        milestoneId,
        completed
    ) => {
        if (savingId) return;
        const actionId = `${roadmapId}-${milestoneId}`;

        setSavingId(actionId);
        setError("");
        setMessage("");
        setFailedUpdate(null);

        try {
            const response = await axiosClient.patch(
                `/skill-roadmaps/${roadmapId}/milestones/${milestoneId}/progress`,
                { completed }
            );

            const updatedRoadmap = response.data.roadmap;

            setRoadmaps(previous =>
                previous.map(roadmap =>
                    roadmap._id === roadmapId
                        ? {
                            ...roadmap,
                            semesters: updatedRoadmap.semesters
                        }
                        : roadmap
                )
            );

            setMessage(
                response.data.message ||
                "Your progress has been updated."
            );

        } catch (err) {
            setFailedUpdate({ roadmapId, milestoneId, completed });
            setError(
                err.response?.data?.message ||
                "Unable to update progress."
            );
        } finally {
            setSavingId("");
        }
    };

    if (loading) {
        return (
            <p className="loading-message">
                Loading your skill roadmap...
            </p>
        );
    }

    return (
        <main className="auth-card wide">

            <h1>Mentora</h1>
            <h2>My Skill Roadmap</h2>

            <p className="hint">
                Follow your mentor's learning plan and track
                your completed milestones.
            </p>

            {message && (
                <p style={{ color: "green" }} role="status">
                    {message}
                </p>
            )}

            {error && (
                <div role="alert">
                    <p className="error">{error}</p>
                    {failedUpdate && (
                        <button type="button" disabled={Boolean(savingId)}
                            onClick={() => updateProgress(failedUpdate.roadmapId, failedUpdate.milestoneId, failedUpdate.completed)}>
                            Retry update
                        </button>
                    )}
                </div>
            )}

            {loadError && (
                <div role="alert">
                    <p className="error">{loadError}</p>
                    <button type="button" onClick={retryLoad}>Retry loading</button>
                </div>
            )}

            {!loadError && (roadmaps.length === 0 ? (
                <p>
                    Your mentor has not assigned a skill roadmap yet.
                </p>
            ) : (
                roadmaps.map(roadmap => {
                    const progress = calculateProgress(
                        roadmap.semesters
                    );

                    return (
                        <section
                            key={roadmap._id}
                            style={{
                                border: "1px solid #dbe3ef",
                                borderRadius: "10px",
                                padding: "18px",
                                marginBottom: "22px"
                            }}
                        >

                            <h2>
                                {roadmap.careerGoalSnapshot ||
                                    "Your Career Roadmap"}
                            </h2>

                            <p>
                                <strong>Mentor:</strong>{" "}
                                {roadmap.mentor?.name || "Assigned Mentor"}
                            </p>

                            <p>
                                <strong>Overall Progress:</strong>{" "}
                                {progress.completed}/{progress.total}
                            </p>

                            <h3>
                                {progress.percentage}% Completed
                            </h3>

                            <div
                                style={{
                                    height: "12px",
                                    background: "#e5e7eb",
                                    borderRadius: "20px",
                                    overflow: "hidden",
                                    marginBottom: "20px"
                                }}
                            >
                                <div
                                    style={{
                                        height: "100%",
                                        width: `${progress.percentage}%`,
                                        background: "#16a34a",
                                        transition: "width 0.3s"
                                    }}
                                />
                            </div>

                            {roadmap.semesters.map(semester => {
                                const semesterProgress =
                                    calculateProgress([semester]);

                                return (
                                    <div
                                        key={semester._id}
                                        style={{
                                            background: "#f8fafc",
                                            padding: "15px",
                                            borderRadius: "8px",
                                            marginBottom: "15px"
                                        }}
                                    >

                                        <h3>Semester {semester.semesterNumber}: {semester.title}</h3>

                                        <p>
                                            <strong>Semester Progress:</strong>{" "}
                                            {semesterProgress.completed}/
                                            {semesterProgress.total} completed
                                        </p>

                                        {semester.milestones.map(milestone => {
                                            const actionId =
                                                `${roadmap._id}-${milestone._id}`;

                                            return (
                                                <article
                                                    key={milestone._id}
                                                    style={{
                                                        background: "white",
                                                        border: "1px solid #e2e8f0",
                                                        padding: "14px",
                                                        borderRadius: "8px",
                                                        marginBottom: "12px"
                                                    }}
                                                >

                                                    <h4>
                                                        {milestone.title}
                                                    </h4>

                                                    <p>
                                                        {milestone.description}
                                                    </p>

                                                    <p>
                                                        <strong>Skills:</strong>{" "}
                                                        {milestone.skills?.length
                                                            ? milestone.skills.join(", ")
                                                            : "Not specified"}
                                                    </p>

                                                    <p>
                                                        <strong>Target Date:</strong>{" "}
                                                        {milestone.dueDate
                                                            ? new Date(
                                                                milestone.dueDate
                                                            ).toLocaleDateString(undefined, { timeZone: "UTC" })
                                                            : "Not specified"}
                                                    </p>

                                                    <p>
                                                        <strong>Status:</strong>{" "}
                                                        {milestone.completed
                                                            ? "Completed"
                                                            : "Not Completed"}
                                                    </p>

                                                    {milestone.completedAt && (
                                                        <p>
                                                            <strong>Completed At:</strong>{" "}
                                                            {new Date(milestone.completedAt).toLocaleString()}
                                                        </p>
                                                    )}

                                                    <button
                                                        type="button"
                                                        disabled={Boolean(savingId)}
                                                        onClick={() =>
                                                            updateProgress(
                                                                roadmap._id,
                                                                milestone._id,
                                                                !milestone.completed
                                                            )
                                                        }
                                                        style={{
                                                            background: milestone.completed
                                                                ? "#64748b"
                                                                : "#16a34a"
                                                        }}
                                                    >
                                                        {savingId === actionId
                                                            ? "Updating..."
                                                            : milestone.completed
                                                                ? "Mark as Not Completed"
                                                                : "Mark as Complete"}
                                                    </button>

                                                </article>
                                            );
                                        })}

                                    </div>
                                );
                            })}

                        </section>
                    );
                })
            ))}

            <p>
                <Link to="/dashboard">Back to Dashboard</Link>
            </p>

        </main>
    );
}

export default StudentRoadmap;
