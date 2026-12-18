import { MainFrameController } from './ui/MainFrameController.js';
import { showError } from './ui/Controls.js';

try { new MainFrameController(); }
catch (error) { showError(`Main frame of app crashed during initialization.\n${error.message}`); }
