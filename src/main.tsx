import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { ToastViewport } from './components/ui/Toast';
import { RouterApp } from './RouterApp';
import { migrateLegacyIndexedDbs, migrateLegacyStorageSync } from './services/storageMigration';
import './index.css';

// Run safe legacy -> MechD storage migration before store hydration
migrateLegacyStorageSync();
void migrateLegacyIndexedDbs();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user" transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}>
      <RouterApp />
      <ToastViewport />
    </MotionConfig>
  </StrictMode>
);
