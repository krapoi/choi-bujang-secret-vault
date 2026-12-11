// Notice data is unavailable until the server has a configured authority source.
export default function handler(request, response) {
  response.setHeader('X-Resource-Id', 'notices');
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
  }
  return response.status(403).json({ error: 'NOTICE_ACCESS_UNAVAILABLE' });
}
