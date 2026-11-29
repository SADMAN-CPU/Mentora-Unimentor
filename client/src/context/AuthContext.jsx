
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState
} from "react";

import axiosClient from "../api/axiosClient";

const AuthContext = createContext(null);

export const MENTOR_ROLES = [
  "Senior Student",
  "Alumni",
  "Industry Expert"
];

export const MENTEE_ROLES = [
  "Junior Student"
];

export const ADMIN_ROLES = [
  "Admin"
];

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    sessionStorage.removeItem("mentora_token");
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await axiosClient.get("/auth/me");

      setUser(data.user);
      return data.user;
    } catch (error) {
      console.error("Refresh User Error:", error);
      logout();
      return null;
    }
  }, [logout]);

  useEffect(() => {
    const restoreSession = async () => {
      const token = sessionStorage.getItem("mentora_token");

      if (!token) {
        setLoading(false);
        return;
      }

      await refreshUser();
      setLoading(false);
    };

    restoreSession();
  }, [refreshUser]);

  const login = async (email, password) => {
    const { data } = await axiosClient.post("/auth/login", {
      email,
      password
    });

    if (!data.token) {
      throw new Error("Login token not received");
    }

    sessionStorage.setItem("mentora_token", data.token);

    const loggedInUser = await refreshUser();

    if (!loggedInUser) {
      throw new Error("Unable to load user profile");
    }

    return loggedInUser;
  };

  const register = async (formData) => {
    const { data } = await axiosClient.post(
      "/auth/register",
      formData
    );

    return data;
  };

  const value = {
    user,
    setUser,
    loading,
    login,
    register,
    logout,
    refreshUser,
    isAuthenticated: Boolean(user)
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
};
