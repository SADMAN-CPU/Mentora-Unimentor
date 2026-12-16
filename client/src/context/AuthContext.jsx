import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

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

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
};
