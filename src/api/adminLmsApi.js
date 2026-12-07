import api from "@/api/axiosClient.jsx";

const root = "/admin/lms";
const accounts = (role) => `${root}/accounts/${role}`;

export const adminLmsApi = {
  dashboard: (classId, signal) => api.get(`${root}/dashboard`, { params: { classId: classId || undefined }, signal }),
  accounts: (role, signal) => api.get(accounts(role), { signal }),
  account: (role, id, signal) => api.get(`${accounts(role)}/${id}`, { signal }),
  createTeacher: (data) => api.post(`${root}/teachers`, data),
  updateTeacher: (id, data) => api.put(`${root}/teachers/${id}`, data),
  accountStatus: (role, id, active) => api.put(`${accounts(role)}/${id}/status`, { active }),
  courses: (signal) => api.get(`${root}/courses`, { signal }),
  courseStatus: (id, archived) => api.put(`${root}/courses/${id}/status`, { archived }),
};
