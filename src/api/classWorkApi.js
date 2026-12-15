import api from "@/api/axiosClient.jsx";

const scope = (classId) => `/classrooms/${classId}`;

export const classWorkApi = {
  assignments: (classId, signal) => api.get(`${scope(classId)}/assignments`, { signal }),
  studentAssignments: (classId, signal) => api.get(`/student/classes/${classId}/assignments`, { signal }),
  deleteAssignment: (classId, id) => api.delete(`${scope(classId)}/assignments/${id}`),
  assign: (classId, data) => api.post(`${scope(classId)}/assignments`, data),
  complete: (classId, assignmentId, recipientId) =>
    api.post(`${scope(classId)}/assignments/${assignmentId}/recipients/${recipientId}/complete`),
  result: (classId, id, signal) => api.get(`${scope(classId)}/assignment-attempts/${id}`, { signal }),
  resources: (classId, signal) => api.get(`${scope(classId)}/resources`, { signal }),
  upload: (classId, data) => api.post(`${scope(classId)}/resources`, data, {
    headers: { "Content-Type": undefined }, timeout: 60000,
  }),
  updateResource: (classId, id, data) => api.put(`${scope(classId)}/resources/${id}`, data),
  deleteResource: (classId, id) => api.delete(`${scope(classId)}/resources/${id}`),
  download: (classId, id) => api.get(`${scope(classId)}/resources/${id}/download`, { responseType: "blob" }),
};
