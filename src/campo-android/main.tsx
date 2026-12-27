import { createRoot } from 'react-dom/client';
import CampoAndroidApp from './CampoAndroidApp';
import '@/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('FKT Campo root element not found');

createRoot(root).render(<CampoAndroidApp />);
