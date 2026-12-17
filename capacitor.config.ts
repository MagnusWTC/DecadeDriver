import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.magnuswtc.decadedriver',
  appName: 'DecadeDriver 3D',
  webDir: 'dist',
  android: {
    backgroundColor: '#07070d',
    allowMixedContent: true
  },
  server: {
    androidScheme: 'https'
  }
};

export default config;
