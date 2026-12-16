
import axios from "axios";

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5050/api",
  timeout: 15000
});

// Automatically attach JWT token
axiosClient.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("mentora_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Let the browser set multipart boundary for FormData
  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  }

  return config;
});

// Centralized error handler
export const getErrorMessage = (
  error,
  fallback = "Something went wrong"
) => {
  return (
    error.response?.data?.message ||
    error.message ||
    fallback
  );
};

export default axiosClient;
