import { maintenancePreview } from './maintenance-preview.mjs';

export const onRequest = context => maintenancePreview(context);
