import sarvam from '../vercel-app/api/sarvam.mjs';

export default { fetch: request => sarvam.fetch(request) };
