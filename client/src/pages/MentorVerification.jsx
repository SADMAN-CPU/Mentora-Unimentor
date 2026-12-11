
import { useEffect, useRef, useState } from "react";
import axiosClient, { getErrorMessage } from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";

const DOCUMENT_TYPES = {
  "Senior Student": {
    value: "student_id",
    label: "Student ID"
  },
  Alumni: {
    value: "graduation_record",
    label: "Alumni Certificate"
  },
  "Industry Expert": {
    value: "company_id",
    label: "Employment Certificate"
  }
};

function MentorVerification() {
  const { user, refreshUser } = useAuth();

  const fileInputRef = useRef(null);

  const [document, setDocument] = useState(null);
  const [verification, setVerification] = useState(null);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const documentInfo = DOCUMENT_TYPES[user?.role];

  useEffect(() => {
    const fetchVerification = async () => {
      try {
        const { data } = await axiosClient.get(
          "/verification/my-verification"
        );

        setVerification(data.verification);
      } catch (error) {
        if (error.response?.status !== 404) {
          setMessage(
            getErrorMessage(error, "Unable to load verification status")
          );
          setMessageType("error");
        }
      } finally {
        setFetching(false);
      }
    };

    if (user) {
      fetchVerification();
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!documentInfo || !document) {
      setMessage("Please upload your verification document.");
      setMessageType("error");
      return;
    }

    if (
      verification?.status === "pending" ||
      verification?.status === "approved" ||
      user.verified
    ) {
      setMessage("You cannot submit another verification request.");
      setMessageType("error");
      return;
    }

    const formData = new FormData();

    formData.append("documentType", documentInfo.value);
    formData.append("document", document);

    setLoading(true);
    setMessage("");

    try {
      const { data } = await axiosClient.post(
        "/verification/submit",
        formData
      );

      setMessage(data.message);
      setMessageType("success");

      setVerification(data.verification);

      setDocument(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

    } catch (error) {
      setMessage(
        getErrorMessage(error, "Failed to submit verification.")
      );
      setMessageType("error");

    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return <p>Please login to continue.</p>;
  }

  if (!documentInfo) {
    return (
      <div className="auth-card">
        <h2>Mentor Verification</h2>
        <p>Your account is not eligible for mentor verification.</p>
      </div>
    );
  }

  if (fetching) {
    return <p>Loading verification status...</p>;
  }

  if (user.verified || verification?.status === "approved") {
    return (
      <div className="auth-card">
        <h1>Mentor Verification</h1>
        <p className="success">Your account is verified!</p>
      </div>
    );
  }

  return (
    <div className="auth-card">

      <h1>Mentor Verification</h1>

      <p><strong>Name:</strong> {user.name}</p>
      <p><strong>Role:</strong> {user.role}</p>

      <p>
        <strong>Required Document:</strong> {documentInfo.label}
      </p>

      {verification?.status === "pending" && (
        <p className="success">
          Your verification request is pending Admin approval.
        </p>
      )}

      {verification?.status === "rejected" && (
        <div className="error">
          <p>Your previous verification was rejected.</p>
          <p>Admin Note: {verification.adminNote}</p>
          <p>You can submit a new document.</p>
        </div>
      )}

      {verification?.status !== "pending" && (
        <form onSubmit={handleSubmit}>

          <label>Document Type</label>

          <input
            type="text"
            value={documentInfo.label}
            readOnly
          />

          <label>Upload Verification Document</label>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(e) => {
              setDocument(e.target.files[0] || null);
              setMessage("");
            }}
            required
          />

          <button type="submit" disabled={loading}>
            {loading ? "Submitting..." : "Submit Verification"}
          </button>

        </form>
      )}

      {message && (
        <p className={messageType}>
          {message}
        </p>
      )}

    </div>
  );
}

export default MentorVerification;
