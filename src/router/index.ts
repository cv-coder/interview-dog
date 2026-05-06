import { createRouter, createWebHistory } from "vue-router";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "main",
      component: () => import("../views/MainWindow.vue"),
    },
    {
      path: "/floating",
      name: "floating",
      component: () => import("../views/FloatingWindow.vue"),
    },
  ],
});

export default router;
