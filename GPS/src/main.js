import { createApp } from 'vue';
import App from './App.vue';
import './styles/awa-tokens.css';
import { installDemoFetchInterceptor } from './utils/demoMockData.js';

installDemoFetchInterceptor();
createApp(App).mount('#app');
