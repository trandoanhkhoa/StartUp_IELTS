import PlacementResults from "@/pages/general/PlacementResults";
import PlacementTest from "@/pages/general/PlacementTest.jsx";
import Login from "@/pages/general/login.jsx";
import Register from "@/pages/general/register.jsx";
import Home from "@/pages/general/index.jsx";
import Reading, { ReadingFullTestsPage } from "@/pages/general/reading/reading.jsx";
import Listening from "@/pages/general/listening/listening.jsx";
import Writing from "@/pages/general/writing/writing.jsx";
import WritingFullPage from "@/pages/student/writingfull.jsx";
import ReadingTest from "@/pages/general/reading/readingtest.jsx";
import ListeningTest, { FullListeningTestPage } from "@/pages/general/listening/listeningtest.jsx";
import ListeningFullTests from "@/pages/general/listening/listeningfulltests.jsx";
import ListeningReview, { FullListeningReviewPage } from "@/pages/general/listening/listeningreview.jsx";
import TypeofTest from "@/pages/general/typeoftest.jsx";
import Dictation from "@/pages/general/dictation/dictation.jsx"
import DictationDetail from "@/pages/general/dictation/dictation_detail.jsx"

import Layout from "@/components/Layout/index.jsx";
import TeacherLayout from "@/components/Layout/TeacherLayout.jsx";
import AdminLayout from "@/components/Layout/AdminLayout.jsx";

import { AdminClassWork, StudentClassWork, TeacherClassWork } from "@/pages/teacher/ClassWork.jsx";
import MyClasses from "@/pages/student/MyClasses.jsx";
import StudentDashboard from "@/pages/student/index.jsx";
import WritingTest, { WritingResultPage } from "@/pages/student/writingtest.jsx";
import History from "@/pages/student/history.jsx";
import Vocabulary from "@/pages/student/vocabulary.jsx";

import TeacherDashBoard from "@/pages/teacher/dashboard.jsx";
import Courses, { AdminCourseDesigner } from "@/pages/teacher/course.jsx";
import Classes from "@/pages/teacher/class.jsx";
import Students from "@/pages/teacher/student.jsx";

import AdminDashBoard from "@/pages/admin/dashboard.jsx";
import { AdminClasses, LegacyClassDetail } from "@/pages/admin/LmsClasses.jsx";
import { AdminTeachers, AdminTeacherDetail, AdminStudents, AdminStudentDetail } from "@/pages/admin/LmsAccounts.jsx";
import AdminCourses from "@/pages/admin/LmsCourses.jsx";
import AdminSettings from "@/pages/admin/settings.jsx";
import AdminWriting from "@/pages/admin/writings/index.jsx";
import AdminAddWriting from "@/pages/admin/writings/addwriting.jsx";

//PAGE403
import page403 from "@/pages/general/page403.jsx";

export const publicRoutes = [
  { path: "/teacher-placement-tests", component: PlacementResults, layout: TeacherLayout, roles: ["teacher", "admin"] },
  { path: "/admin-placement-tests", component: PlacementResults, layout: AdminLayout, roles: ["admin"] },
  { path: "/placement-test", component: PlacementTest, layout: null },
  { path: "/", component: Home, layout: null },
  { path: "/login", component: Login, layout: null },
  { path: "/register", component: Register, layout: null },
  { path: "/reading", component: Reading, layout: Layout },
  { path: "/reading-full-tests", component: ReadingFullTestsPage, layout: Layout },
  { path: "/listening", component: Listening, layout: Layout },
  { path: "/listening-full-tests", component: ListeningFullTests, layout: Layout },
  { path: "/listening-full-test/:id", component: FullListeningTestPage, layout: null },
  { path: "/listening-full-test/:id/review", component: FullListeningReviewPage, layout: null },
  { path: "/writing", component: Writing, layout: Layout },
  { path: "/writing-full", component: WritingFullPage, layout: Layout },
  { path: "/type-of-test", component: TypeofTest, layout: null },
  { path: "/page403", component: page403, layout: null },

  { path: "/writingtest/:id", component: WritingTest, layout: null },
  { path: "/writingtest", component: WritingTest, layout: null },
  { path: "/writing-result/:id", component: WritingResultPage, layout: null },
  { path: "/reading-test", component: ReadingTest, layout: null },
  { path: "/reading-test/:id", component: ReadingTest, layout: null },
  { path: "/reading-test/:id/review", component: ReadingTest, layout: null },
  { path: "/listening-test/:id", component: ListeningTest, layout: null },
  { path: "/listening-test/:id/review", component: ListeningReview, layout: null },
  { path: "/dictation", component: Dictation, layout: Layout },
  { path: "/dictationdetail", component: DictationDetail, layout: Layout },
  { path: "/dictationdetail/:listeningId", component: DictationDetail, layout: Layout },


];
//Routes need to login for accessing
export const privateRoutes = [
  { path: "/my-classes/:classId", component: StudentClassWork, layout: Layout, roles: ["student", "admin"] },
  { path: "/teacher-class/:classId/work", component: TeacherClassWork, layout: TeacherLayout, roles: ["teacher", "admin"] },
  { path: "/my-classes", component: MyClasses, layout: Layout, roles: ["student", "admin"] },
  { path: "/dashboard", component: StudentDashboard, layout: Layout, roles: ["student", "admin"] },
  { path: "/history", component: History, layout: Layout, roles: ["student", "admin"] },
  { path: "/vocabulary", component: Vocabulary, layout: Layout, roles: ["student", "admin"] },
  {
    path: "/admin-settings",
    component: AdminSettings,
    layout: AdminLayout,
    roles: ["admin"],
  },
  {
    path: "/teacher-dashboard",
    component: TeacherDashBoard,
    layout: TeacherLayout,
    roles: ["admin", "teacher"],
  },
  {
    path: "/teacher-course",
    component: Courses,
    layout: TeacherLayout,
    roles: ["admin", "teacher"],
  },
  {
    path: "/teacher-class",
    component: Classes,
    layout: TeacherLayout,
    roles: ["admin", "teacher"],
  },
  {
    path: "/teacher-student",
    component: Students,
    layout: TeacherLayout,
    roles: ["admin", "teacher"],
  },

  {
    path: "/admin-dashboard",
    component: AdminDashBoard,
    layout: AdminLayout,
    roles: ["admin"],
  },
  {
    path: "/admin-class",
    component: AdminClasses,
    layout: AdminLayout,
    roles: ["admin"],
  },
  { path: "/admin-class/:classId/work", component: AdminClassWork, layout: AdminLayout, roles: ["admin"] },
  { path: "/admin-course", component: AdminCourses, layout: AdminLayout, roles: ["admin"] },
  { path: "/admin-course/design", component: AdminCourseDesigner, layout: AdminLayout, roles: ["admin"] },
  { path: "/admin-detailstudent", component: AdminStudentDetail, layout: AdminLayout, roles: ["admin"] },
  {
    path: "/admin-detailclass",
    component: LegacyClassDetail,
    layout: AdminLayout,
    roles: ["admin"],
  },
  {
    path: "/admin-detailteacher",
    component: AdminTeacherDetail,
    layout: AdminLayout,
    roles: ["admin"],
  },
  {
    path: "/admin-teachers",
    component: AdminTeachers,
    layout: AdminLayout,
    roles: ["admin"],
  },
  {
    path: "/admin-students",
    component: AdminStudents,
    layout: AdminLayout,
    roles: ["admin"],
  },
  {
    path: "/admin-writing",
    component: AdminWriting,
    layout: AdminLayout,
    roles: ["admin"],
  },
  {
    path: "/admin-addwriting",
    component: AdminAddWriting,
    layout: AdminLayout,
    roles: ["admin"],
  },

];
