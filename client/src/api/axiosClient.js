
import axios from "axios";

const axiosClient = axios.create({
  baseURL: "http://localhost:5050/api"
});

axiosClient.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("mentora_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export const getErrorMessage = (error, fallback = "Something went wrong") => {
  return (
    error.response?.data?.message ||
    error.message ||
    fallback
  );
};

export default axiosClient;
