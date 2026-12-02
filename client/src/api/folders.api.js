import api from "./axios";

export const foldersApi = {
  create: (data) => api.post("/folders", data), // data is { name, parentId }
  list: (parentId = null, options = {}) => {
    const params = {};
    if (parentId) params.parentId = parentId;
    return api.get("/folders", { ...options, params });
  },
  getById: (id, options = {}) => api.get(`/folders/${id}`, options),
  update: (id, data) => api.patch(`/folders/${id}`, data),
  delete: (id) => api.delete(`/folders/${id}`),
};
