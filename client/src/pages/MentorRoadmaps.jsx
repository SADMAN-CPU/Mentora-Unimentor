import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axiosClient from "../api/axiosClient";

const createMilestone = () => ({
    title: "",
    description: "",
    skills: "",
    dueDate: ""
});

const createSemester = (number) => ({
    semesterNumber: number,
    title: `Semester ${number}`,
    milestones: [createMilestone()]
});

function MentorRoadmaps() {
    const [acceptedRequests, setAcceptedRequests] = useState([]);
    const [roadmaps, setRoadmaps] = useState([]);

    const [selectedRequest, setSelectedRequest] = useState("");
    const [semesters, setSemesters] = useState([
        createSemester(1)
    ]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [error, setError] = useState("");
    const [loadError, setLoadError] = useState("");
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [message, setMessage] = useState("");

    // Load accepted students and existing roadmaps.
    const fetchData = useCallback(async () => {
        const [requestResponse, roadmapResponse] =
            await Promise.all([
                axiosClient.get("/mentorship-requests/received"),
                axiosClient.get("/skill-roadmaps/mentor")
            ]);

        const allRequests = requestResponse.data.requests;
        const savedRoadmaps = roadmapResponse.data.roadmaps;
        if (!Array.isArray(allRequests) || !Array.isArray(savedRoadmaps)) {
            throw new Error("Invalid roadmap response.");
        }

        const assignedRequestIds = new Set(
            savedRoadmaps.map(roadmap =>
                String(
                    roadmap.mentorshipRequest?._id ||
                    roadmap.mentorshipRequest
                )
            )
        );

        const availableRequests = allRequests.filter(
            request =>
                request.status === "Accepted" &&
                request.junior?._id &&
                !assignedRequestIds.has(String(request._id))
        );

        return { availableRequests, savedRoadmaps };
    }, []);

    useEffect(() => {
        let isActive = true;

        const loadData = async () => {
            try {
                const { availableRequests, savedRoadmaps } =
                    await fetchData();

                if (!isActive) return;

                setRoadmaps(savedRoadmaps);
                setAcceptedRequests(availableRequests);

                setSelectedRequest(current =>
                    availableRequests.some(
                        request => request._id === current
                    )
                        ? current
                        : availableRequests[0]?._id || ""
                );

                setLoadError("");
            } catch (err) {
                if (!isActive) return;

                setLoadError(
                    err.response?.data?.message ||
                    "Unable to load roadmap information."
                );
            } finally {
                if (isActive) setLoading(false);
            }
        };

        void loadData();

        return () => {
            isActive = false;
        };
    }, [fetchData, loadAttempt]);

    const retryLoad = () => {
        setLoading(true);
        setLoadError("");
        setLoadAttempt(attempt => attempt + 1);
    };

    // Update semester information.
    const updateSemester = (index, field, value) => {
        setSemesters(previous =>
            previous.map((semester, i) =>
                i === index
                    ? { ...semester, [field]: value }
                    : semester
            )
        );
    };

    // Add a new semester.
    const addSemester = () => {
        setSemesters(previous => {
            if (previous.length >= 12) return previous;

            const usedNumbers = new Set(previous.map(item => Number(item.semesterNumber)));
            const nextNumber = Array.from({ length: 12 }, (_, i) => i + 1)
                .find(number => !usedNumbers.has(number));

            return [
                ...previous,
                createSemester(nextNumber)
            ];
        });
    };

    // Remove a semester.
    const removeSemester = index => {
        setSemesters(previous =>
            previous.length > 1
                ? previous.filter((_, i) => i !== index)
                : previous
        );
    };

    // Add milestone.
    const addMilestone = semesterIndex => {
        setSemesters(previous =>
            previous.map((semester, i) => {
                if (i !== semesterIndex) return semester;

                if (semester.milestones.length >= 30) {
                    return semester;
                }

                return {
                    ...semester,
                    milestones: [
                        ...semester.milestones,
                        createMilestone()
                    ]
                };
            })
        );
    };

    // Update milestone.
    const updateMilestone = (
        semesterIndex,
        milestoneIndex,
        field,
        value
    ) => {
        setSemesters(previous =>
            previous.map((semester, i) => {
                if (i !== semesterIndex) return semester;

                return {
                    ...semester,
                    milestones: semester.milestones.map(
                        (milestone, j) =>
                            j === milestoneIndex
                                ? { ...milestone, [field]: value }
                                : milestone
                    )
                };
            })
        );
    };

    // Remove milestone.
    const removeMilestone = (
        semesterIndex,
        milestoneIndex
    ) => {
        setSemesters(previous =>
            previous.map((semester, i) => {
                if (i !== semesterIndex || semester.milestones.length <= 1) return semester;

                return {
                    ...semester,
                    milestones: semester.milestones.filter(
                        (_, j) => j !== milestoneIndex
                    )
                };
            })
        );
    };

    // Submit roadmap.
    const handleSubmit = async event => {
        event.preventDefault();
        if (saving || loading || loadError) return;

        setError("");
        setMessage("");

        if (!acceptedRequests.some(request => request._id === selectedRequest)) {
            setError("Please select an accepted student.");
            return;
        }

        const numbers = semesters.map(semester => Number(semester.semesterNumber));
        if (semesters.length < 1 || semesters.length > 12 ||
            new Set(numbers).size !== numbers.length ||
            numbers.some(number => !Number.isInteger(number) || number < 1 || number > 12)) {
            setError("Provide 1–12 semesters with unique numbers from 1 to 12.");
            return;
        }

        const invalidSemester = semesters.some(
            semester =>
                !semester.title.trim() ||
                semester.title.trim().length > 100 ||
                semester.milestones.length < 1 ||
                semester.milestones.length > 30 ||
                semester.milestones.some(
                    milestone => !milestone.title.trim() || milestone.title.trim().length > 150 ||
                        milestone.description.trim().length > 1000
                )
        );

        if (invalidSemester) {
            setError(
                "Each semester needs a title (up to 100 characters) and 1–30 milestones with titles (up to 150 characters) and descriptions up to 1000 characters."
            );
            return;
        }

        const invalidDate = semesters.some(semester => semester.milestones.some(milestone => {
            if (!milestone.dueDate) return false;
            const date = new Date(milestone.dueDate);
            return !/^\d{4}-\d{2}-\d{2}$/.test(milestone.dueDate) ||
                Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== milestone.dueDate;
        }));
        if (invalidDate) {
            setError("Please enter valid milestone due dates.");
            return;
        }

        const formattedSemesters = semesters.map(
            semester => ({
                semesterNumber: Number(semester.semesterNumber),
                title: semester.title.trim(),

                milestones: semester.milestones.map(
                    milestone => ({
                        title: milestone.title.trim(),
                        description: milestone.description.trim(),

                        skills: milestone.skills
                            .split(",")
                            .map(skill => skill.trim())
                            .filter(Boolean),

                        dueDate: milestone.dueDate || null
                    })
                )
            })
        );

        setSaving(true);

        try {
            const response = await axiosClient.post(
                "/skill-roadmaps",
                {
                    mentorshipRequestId: selectedRequest,
                    semesters: formattedSemesters
                }
            );

            setMessage(
                response.data.message ||
                "Skill roadmap assigned successfully."
            );

            setSemesters([createSemester(1)]);

            // The POST already saved successfully; use its result without a second request.
            const student = acceptedRequests.find(request => request._id === selectedRequest)?.junior;
            setRoadmaps(previous => [{ ...response.data.roadmap, student }, ...previous]);
            const availableRequests = acceptedRequests.filter(request => request._id !== selectedRequest);
            setAcceptedRequests(availableRequests);
            setSelectedRequest(availableRequests[0]?._id || "");

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to create roadmap."
            );
            if (err.response?.status === 409) retryLoad();
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <p className="loading-message">
                Loading roadmaps...
            </p>
        );
    }

    return (
        <main className="auth-card wide">

            <h1>Mentora</h1>
            <h2>Manage Skill Roadmaps</h2>

            <p className="hint">
                Create semester-wise learning plans for your
                accepted students.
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

            {loadError && (
                <div role="alert">
                    <p className="error">{loadError}</p>
                    <button type="button" onClick={retryLoad}>Retry loading</button>
                </div>
            )}

            <hr />

            <h2>Create New Roadmap</h2>

            {!loadError && (acceptedRequests.length === 0 ? (
                <p className="hint">
                    No accepted student is available for a new roadmap.
                    Students with an assigned roadmap are listed below.
                </p>
            ) : (
                <form onSubmit={handleSubmit}>

                    <label htmlFor="roadmap-student">
                        Select Accepted Student
                    </label>

                    <select
                        id="roadmap-student"
                        value={selectedRequest}
                        onChange={event =>
                            setSelectedRequest(event.target.value)
                        }
                        required
                        disabled={saving}
                    >
                        {acceptedRequests.map(request => (
                            <option key={request._id} value={request._id}>
                                {request.junior?.name || "Student"} —{" "}
                                {request.junior?.department || "Department"}
                            </option>
                        ))}
                    </select>

                    {semesters.map((semester, semesterIndex) => (
                        <fieldset key={semesterIndex}>

                            <legend>
                                Semester {semester.semesterNumber}
                            </legend>

                            <label>
                                Semester Title
                            </label>

                            <input
                                value={semester.title}
                                disabled={saving}
                                onChange={event =>
                                    updateSemester(
                                        semesterIndex,
                                        "title",
                                        event.target.value
                                    )
                                }
                                placeholder="e.g. Frontend Development"
                                maxLength={100}
                                required
                            />

                            <h3>Learning Milestones</h3>

                            {semester.milestones.map(
                                (milestone, milestoneIndex) => (
                                    <div
                                        key={milestoneIndex}
                                        style={{
                                            background: "#f8fafc",
                                            padding: "14px",
                                            borderRadius: "8px",
                                            marginBottom: "12px",
                                            border: "1px solid #e2e8f0"
                                        }}
                                    >

                                        <h4>
                                            Milestone {milestoneIndex + 1}
                                        </h4>

                                        <label>Milestone Title</label>

                                        <input
                                            value={milestone.title}
                                            disabled={saving}
                                            onChange={event =>
                                                updateMilestone(
                                                    semesterIndex,
                                                    milestoneIndex,
                                                    "title",
                                                    event.target.value
                                                )
                                            }
                                            placeholder="e.g. Learn HTML and CSS"
                                            maxLength={150}
                                            required
                                        />

                                        <label>Description</label>

                                        <textarea
                                            disabled={saving}
                                            rows={3}
                                            value={milestone.description}
                                            onChange={event =>
                                                updateMilestone(
                                                    semesterIndex,
                                                    milestoneIndex,
                                                    "description",
                                                    event.target.value
                                                )
                                            }
                                            placeholder="Explain what the student needs to learn..."
                                            maxLength={1000}
                                        />

                                        <label>Skills</label>

                                        <input
                                            value={milestone.skills}
                                            disabled={saving}
                                            onChange={event =>
                                                updateMilestone(
                                                    semesterIndex,
                                                    milestoneIndex,
                                                    "skills",
                                                    event.target.value
                                                )
                                            }
                                            placeholder="HTML, CSS, JavaScript"
                                        />

                                        <label>Target Date</label>

                                        <input
                                            type="date"
                                            disabled={saving}
                                            value={milestone.dueDate}
                                            onChange={event =>
                                                updateMilestone(
                                                    semesterIndex,
                                                    milestoneIndex,
                                                    "dueDate",
                                                    event.target.value
                                                )
                                            }
                                        />

                                        <button
                                            type="button"
                                            className="btn-danger-outline"
                                            disabled={saving || semester.milestones.length <= 1}
                                            onClick={() =>
                                                removeMilestone(
                                                    semesterIndex,
                                                    milestoneIndex
                                                )
                                            }
                                        >
                                            Remove Milestone
                                        </button>

                                    </div>
                                )
                            )}

                            <button
                                type="button"
                                className="btn-outline-small"
                                onClick={() => addMilestone(semesterIndex)}
                                disabled={saving || semester.milestones.length >= 30}
                            >
                                + Add Milestone
                            </button>

                            {semesters.length > 1 && (
                                <button
                                    type="button"
                                    className="btn-danger-outline"
                                    disabled={saving}
                                    onClick={() =>
                                        removeSemester(semesterIndex)
                                    }
                                >
                                    Remove Semester
                                </button>
                            )}

                        </fieldset>
                    ))}

                    <button
                        type="button"
                        className="btn-outline-small"
                        onClick={addSemester}
                        disabled={saving || semesters.length >= 12}
                    >
                        + Add Semester
                    </button>

                    <button type="submit" disabled={saving}>
                        {saving
                            ? "Assigning Roadmap..."
                            : "Assign Skill Roadmap"}
                    </button>

                </form>
            ))}

            <hr />

            <h2>Previously Assigned Roadmaps</h2>

            {!loadError && (roadmaps.length === 0 ? (
                <p>No roadmaps assigned yet.</p>
            ) : (
                roadmaps.map(roadmap => (
                    <article
                        key={roadmap._id}
                        style={{
                            padding: "15px",
                            border: "1px solid #ddd",
                            borderRadius: "8px",
                            marginBottom: "15px"
                        }}
                    >
                        <h3>
                            {roadmap.student?.name || "Student"}
                        </h3>

                        <p>
                            <strong>Career Goal:</strong>{" "}
                            {roadmap.careerGoalSnapshot || "Not provided"}
                        </p>

                        <p>
                            <strong>Semesters:</strong>{" "}
                            {roadmap.semesters.length}
                        </p>

                        {roadmap.semesters.map(semester => (
                            <p key={semester._id}>
                                {semester.title} —{" "}
                                {semester.milestones.filter(
                                    item => item.completed
                                ).length}
                                /
                                {semester.milestones.length} completed
                            </p>
                        ))}
                    </article>
                ))
            ))}

            <p>
                <Link to="/dashboard">Back to Dashboard</Link>
            </p>

        </main>
    );
}

export default MentorRoadmaps;
