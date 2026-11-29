
import { useEffect, useState } from "react";
import axiosClient, { getErrorMessage } from "../api/axiosClient";

const AdminVerification = () => {
  const [verifications, setVerifications] = useState([]);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [documentBusyId, setDocumentBusyId] = useState(null);
  const [status, setStatus] = useState({
    type: "",
    message: ""
  });

  useEffect(() => {
    let isMounted = true;

    const fetchVerifications = async () => {
      try {
        const { data } = await axiosClient.get("/admin/verifications");

        if (isMounted) {
          setVerifications(data.verifications || []);
        }
      } catch (err) {
        if (isMounted) {
          setStatus({
            type: "error",
            message: getErrorMessage(err, "Failed to load requests")
          });
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchVerifications();

    return () => {
      isMounted = false;
    };
  }, []);

  const viewDocument = async (id) => {
    setDocumentBusyId(id);

    try {
      const { data } = await axiosClient.get(
        `/admin/verifications/${id}/document`,
        {
          responseType: "blob"
        }
      );

      const url = URL.createObjectURL(data);
      const newWindow = window.open(url, "_blank");

      if (!newWindow) {
        URL.revokeObjectURL(url);

        setStatus({
          type: "error",
          message: "Please allow pop-ups to view the document"
        });

        return;
      }

      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 60000);

    } catch (err) {
      setStatus({
        type: "error",
        message: getErrorMessage(err, "Unable to open document")
      });
    } finally {
      setDocumentBusyId(null);
    }
  };

  const review = async (id, action) => {
    const adminNote = (notes[id] || "").trim();

    if (action === "reject" && !adminNote) {
      setStatus({
        type: "error",
        message: "A rejection reason is required"
      });
      return;
    }

    if (adminNote.length > 500) {
      setStatus({
        type: "error",
        message: "Admin note cannot exceed 500 characters"
      });
      return;
    }

    setBusyId(id);

    setStatus({
      type: "",
      message: ""
    });

    try {
      const { data } = await axiosClient.patch(
        `/admin/verifications/${id}/${action}`,
        { adminNote }
      );

      setVerifications((list) =>
        list.filter((verification) => verification._id !== id)
      );

      setNotes((previous) => {
        const updated = { ...previous };
        delete updated[id];
        return updated;
      });

      setStatus({
        type: "success",
        message: data.message || `Request ${action}d successfully`
      });

    } catch (err) {
      setStatus({
        type: "error",
        message: getErrorMessage(err, `Failed to ${action} request`)
      });
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return <div className="page-loading">Loading...</div>;
  }

  return (
    <div className="page">
      <h1>Pending Verifications</h1>

      {status.message && (
        <div className={`alert alert-${status.type}`}>
          {status.message}
        </div>
      )}

      {verifications.length === 0 ? (
        <div className="card muted">
          No pending verification requests.
        </div>
      ) : (
        verifications.map((v) => (
          <div className="card" key={v._id}>
            <dl className="details">
              <dt>Name</dt>
              <dd>{v.userId?.name || "Deleted user"}</dd>

              <dt>Email</dt>
              <dd>{v.userId?.email || "—"}</dd>

              <dt>Role</dt>
              <dd>{v.userId?.role || "—"}</dd>

              <dt>Document</dt>
              <dd>{v.documentType}</dd>

              <dt>Submitted</dt>
              <dd>
                {v.createdAt
                  ? new Date(v.createdAt).toLocaleString()
                  : "—"}
              </dd>
            </dl>

            <textarea
              rows={2}
              maxLength={500}
              placeholder="Admin note (required for rejection)"
              value={notes[v._id] || ""}
              onChange={(e) =>
                setNotes((previous) => ({
                  ...previous,
                  [v._id]: e.target.value
                }))
              }
              disabled={busyId === v._id}
            />

            <div className="actions">
              <button
                type="button"
                className="btn btn-outline"
                disabled={
                  busyId === v._id ||
                  documentBusyId === v._id
                }
                onClick={() => viewDocument(v._id)}
              >
                {documentBusyId === v._id
                  ? "Opening..."
                  : "View Document"}
              </button>

              <button
                type="button"
                className="btn btn-success"
                disabled={busyId === v._id}
                onClick={() => review(v._id, "approve")}
              >
                {busyId === v._id ? "Processing..." : "Approve"}
              </button>

              <button
                type="button"
                className="btn btn-danger"
                disabled={busyId === v._id}
                onClick={() => review(v._id, "reject")}
              >
                {busyId === v._id ? "Processing..." : "Reject"}
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default AdminVerification;
