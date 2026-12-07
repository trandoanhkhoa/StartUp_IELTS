import axios from "@/api/axiosClient";

const userApi = {
  getReadingTests: (signal) => axios.get("/reading/tests", { signal }),
  getReadingTest: (id, review, signal) => axios.get(`/reading/tests/${id}${review ? "/review" : ""}`, { signal }),

  // Writing Management
  getWritingFilters: (signal) => axios.get('/writing/filters', { signal }),
  gradeWritingAttempt: (data) => axios.post('/writing/practice/attempts', data, { timeout: 75000 }),
  getWritingAttempt: (id, signal) => axios.get(`/writing/practice/attempts/${id}`, { signal }),
  getWritingHistory: (signal) => axios.get('/writing/practice/history', { signal }),
  getallWritings: (data, signal) => {
    return axios.get("/writing/getwritings", { params: data, signal });
  },
  getWritingById: (id, signal) => {
    return axios.get(`/writing/getWritingById/${id}`, { signal });
  },
  getResult: (data) => {
    return axios.post("/writing/getresult", data);
  },
  getvocabularyandstructure: (data) => {
    return axios.post("/writing/getvocabularyandstructure", data);
  },
  getUpgradeWriting: (data) => {
    return axios.post("/writing/upgradewriting", data);
  },
  //Listening Management
  getallDictations: (signal) => {
     return axios.get("/listening/getdictations", { signal });
  },
  getListeningByName: (namebook) =>
  {
    return axios.get(`/listening/getListeningByName/${namebook}`);
  },
  getListeningDetailById: (id) => {
    return axios.get(`/listening/getListeningDetailById/${id}`);
  },
  getListeningAllParts: (signal) => {
    return axios.get("/listeningtests/getListeningParts", { signal });
  },
  getListeningTestById: (id, signal) => {
    return axios.get("/listeningtests/getListeningPartsbyId", { params: { id }, signal });
  },

  getListeningReview: (id, signal) => axios.get(`/listeningtests/${id}/review`, { signal }),

  // checkRole: () => {
  //   return axios.get("/auth/check-role");
  // },

};

export default userApi;
