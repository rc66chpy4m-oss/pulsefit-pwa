import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.pulsefit.app',
  appName: 'PulseFit',
  webDir: 'dist',
  backgroundColor: '#0f111a',
  ios: {
    // The page already handles the notch and the home bar (viewport-fit=cover)
    contentInset: 'never',
  },
};

export default config;