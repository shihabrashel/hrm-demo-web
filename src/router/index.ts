import { requirePageAccess, requireOtpChallenge } from "@/auth/navigation";
import { createRouter, createWebHistory } from "vue-router";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", redirect: "/login" },
    { path: "/login", component: () => import("../views/LoginView.vue") },
    { path: "/verify-otp", component: () => import("../views/VerifyOtpView.vue"), beforeEnter: requireOtpChallenge },
    { path: "/access-denied", component: () => import("../views/AccessDeniedView.vue") },
    {
      path: "/",
      component: () => import("../layouts/HrAdminLayout.vue"),
      meta: { role: "HR_ADMIN" },
      children: [
        { path: "hr-admin", component: () => import("../views/HrAdminHomeView.vue"), meta: { title: "Overview" } },
        { path: "hrm/employees", component: () => import("../views/EmployeesView.vue"), meta: { title: "Employees" } },
        { path: "hrm/rosters", component: () => import("../views/RostersView.vue"), meta: { title: "Rosters" } },
        { path: "users", component: () => import("../views/UsersView.vue"), meta: { title: "Users" } },
        { path: "logs/application", component: () => import("../views/ApplicationLogsView.vue"), meta: { title: "Application Log" } },
        { path: "logs/audit/employees", component: () => import("../views/AuditLogsView.vue"), props: { entityType: "EMPLOYEE" }, meta: { title: "Employee Audit Log" } },
        { path: "logs/audit/users", component: () => import("../views/AuditLogsView.vue"), props: { entityType: "USER" }, meta: { title: "User Audit Log" } },
      ],
    },
    {
      path: "/employee",
      component: () => import("../views/EmployeeHomeView.vue"),
      meta: { role: "EMPLOYEE" },
    },
  ],
});

router.beforeEach(requirePageAccess);

export default router;
