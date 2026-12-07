import api from "@/api/axiosClient.jsx";

const templates = "/classrooms/course-templates";
const classCourses = (classId) => `/classrooms/${classId}/courses`;

export const courseApi = {
  list: (signal) => api.get(templates, { signal }),
  create: (content) => api.post(templates, content),
  update: (id, revision, content) => api.put(`${templates}/${id}`, { revision, content }),
  restore: (id) => api.post(`${templates}/${id}/restore`),
  archive: (id) => api.post(`${templates}/${id}/archive`),
  publish: (id, classId) => api.post(`${templates}/${id}/publish`, { classId }),
  upload: (id, file) => {
    const form = new FormData();
    form.append("file", file);
    return api.post(`${templates}/${id}/materials`, form, {
      headers: { "Content-Type": undefined }, timeout: 60000,
    });
  },
  classList: (classId, signal) => api.get(classCourses(classId), { signal }),
  complete: (classId, courseId, itemId) =>
    api.put(`${classCourses(classId)}/${courseId}/progress/${itemId}`),
  download: (classId, courseId, materialId) =>
    api.get(`${classCourses(classId)}/${courseId}/materials/${materialId}`, { responseType: "blob" }),
};
