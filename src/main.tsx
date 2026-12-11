import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { ToastViewport } from './components/ui/Toast';
import { RouterApp } from './RouterApp';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user" transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}>
      <RouterApp />
      <ToastViewport />
    </MotionConfig>
  </StrictMode>
);
