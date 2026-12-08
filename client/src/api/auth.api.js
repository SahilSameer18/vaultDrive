import api, { beginSessionChange } from "./axios";

const changeSession = (request) => {
  beginSessionChange();
  return request();
};

export const authApi = {
  register: (data) => changeSession(() => api.post("/auth/register", data)),
  login: (data) => changeSession(() => api.post("/auth/login", data)),
  googleLogin: (idToken) => changeSession(() => api.post("/auth/google", { idToken })),
  logout: () => changeSession(() => api.post("/auth/logout")),
  getMe: () => api.get("/auth/me"),
  refresh: () => api.post("/auth/refresh"),
  updateProfile: (data) => api.patch("/auth/profile", data),
  changePassword: (data) => api.patch("/auth/change-password", data),
  updateAvatar: (data) => api.patch("/auth/avatar", data),
};
