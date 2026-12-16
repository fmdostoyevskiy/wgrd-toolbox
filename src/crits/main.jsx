import React from 'react';
import ReactDOM from 'react-dom/client';
import '../index.css';
import '@units-core/compare/compare.css';
import '@units-core/zoom/zoomStore.js';
import '@units-core/theme/themeStore.js';
import './styles.css';
import { CritsApp } from './CritsApp.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(<CritsApp />);
