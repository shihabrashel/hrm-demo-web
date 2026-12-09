import { homeForRoles, session } from "@/auth/auth.ts";
import { createRouter, createWebHistory } from "vue-router";

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", redirect: "/login" },
    { path: "/login", component: () => import("../views/LoginView.vue") },
    {
      path: "/",
      component: () => import("../layouts/HrAdminLayout.vue"),
      meta: { role: "HR_ADMIN" },
      children: [
        { path: "hr-admin", component: () => import("../views/HrAdminHomeView.vue"), meta: { title: "Overview" } },
        { path: "hrm/employees", component: () => import("../views/EmployeesView.vue"), meta: { title: "Employees" } },
        { path: "hrm/rosters", component: () => import("../views/RostersView.vue"), meta: { title: "Rosters" } },
        { path: "users", component: () => import("../views/UsersView.vue"), meta: { title: "Users" } },
      ],
    },
    {
      path: "/employee",
      component: () => import("../views/EmployeeHomeView.vue"),
      meta: { role: "EMPLOYEE" },
    },
  ],
});

router.beforeEach((to) => {
  const requiredRole = to.meta.role;
  if (typeof requiredRole !== "string") return;

  const user = session.value;
  if (!user) return "/login";

  if (!user.roles.includes(requiredRole)) {
    return homeForRoles(user.roles) ?? "/login";
  }
});

export default router;
