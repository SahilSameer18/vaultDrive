import api from "./axios";

export const foldersApi = {
  create: (data) => api.post("/folders", data), // data is { name, parentId }
  list: (parentId = null, options = {}) => {
    const params = { ...options.params };
    if (parentId) params.parentId = parentId;
    return api.get("/folders", { ...options, params });
  },
  getById: (id, options = {}) => api.get(`/folders/${id}`, options),
  update: (id, data) => api.patch(`/folders/${id}`, data),
  setFavourite: (id, isFavourite) => api.patch(`/folders/${id}/favourite`, { isFavourite }),
  delete: (id) => api.delete(`/folders/${id}`),
};
