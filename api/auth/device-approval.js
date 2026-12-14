import { deviceApprovalFromEnv } from '../../src/notes-api.mjs';

export default async function handler(request, response) {
  const approval = deviceApprovalFromEnv();
  if (approval) return approval.handle(request, response);
  response.setHeader('Cache-Control', 'no-store');
  return response.status(503).json({ status: 'unavailable', error: 'DEVICE_APPROVAL_UNAVAILABLE' });
}