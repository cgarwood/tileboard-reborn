import type { RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/onboarding',
    component: () => import('@/pages/OnboardingPage.vue'),
  },
  {
    path: '/config-error',
    component: () => import('@/pages/ConfigErrorPage.vue'),
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    children: [
      { path: '', name: 'dashboard-index', component: () => import('@/pages/DashboardPage.vue') },
      {
        path: ':pageId',
        name: 'dashboard-page',
        component: () => import('@/pages/DashboardPage.vue'),
      },
    ],
  },

  // Always leave this as last one,
  // but you can also remove it
  {
    path: '/:catchAll(.*)*',
    component: () => import('@/pages/ErrorNotFound.vue'),
  },
];

export default routes;
