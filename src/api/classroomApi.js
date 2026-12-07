import api from "@/api/axiosClient.jsx";

export const classroomApi = {
  list: (signal) => api.get("/classrooms", { signal }),
  teachers: (signal) => api.get("/classrooms/teachers", { signal }),
  students: (signal) => api.get("/classrooms/students", { signal }),
  activity: (signal) => api.get("/classrooms/activity", { signal }),
  create: (data) => api.post("/classrooms", data),
  update: (id, data) => api.put(`/classrooms/${id}`, data),
  archive: (id) => api.post(`/classrooms/${id}/archive`),
  roster: (id, signal) => api.get(`/classrooms/${id}/students`, { signal }),
  addStudent: (id, email) => api.post(`/classrooms/${id}/students`, { email }),
  removeStudent: (id, studentId) => api.delete(`/classrooms/${id}/students/${studentId}`),
  myClasses: (signal) => api.get("/student/classes", { signal }),
  join: (code) => api.post("/student/classes/join", { code }),
};

export function classroomError(error, fallback) {
  return error?.response?.data?.message || fallback;
}
