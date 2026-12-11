import { createApp } from 'vue';
import App from './App.vue';
import { installDemoFetchInterceptor } from './utils/demoMockData.js';

installDemoFetchInterceptor();
createApp(App).mount('#app');
