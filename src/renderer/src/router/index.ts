import { createRouter, createWebHashHistory } from 'vue-router'
import ConnectionManager from '@renderer/views/ConnectionManager.vue'
import S3Browser from '@renderer/views/S3Browser.vue'

const routes = [
  {
    path: '/',
    name: 'connections',
    component: ConnectionManager
  },
  {
    path: '/browser/:connectionId/:windowId',
    name: 'browser',
    component: S3Browser,
    props: true
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
