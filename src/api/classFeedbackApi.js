import api from "@/api/axiosClient.jsx";

const feedback = (classId, studentId) => `/classrooms/${classId}/students/${studentId}/feedback`;

export const classFeedbackApi = {
  list: (classId, studentId, signal) => api.get(feedback(classId, studentId), { signal }),
  own: (classId, signal) => api.get(`/student/classes/${classId}/feedback`, { signal }),
  create: (classId, studentId, data) => api.post(feedback(classId, studentId), data),
  update: (classId, studentId, id, data) => api.put(`${feedback(classId, studentId)}/${id}`, data),
};
