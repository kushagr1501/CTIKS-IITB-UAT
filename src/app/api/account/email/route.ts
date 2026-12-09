import { changeLoginEmail } from '@/server/auth/change-email';
import { verifyCsrf } from '@/server/auth/csrf';
import { consumeRateLimit } from '@/server/auth/rate-limit';
import { accountEmailSchema } from '@/server/auth/request-schema';
import { readJson } from '@/server/http/body';
import { errorResponse } from '@/server/http/errors';

export const dynamic = 'force-dynamic';

// Any signed-in account (admin or core faculty) may change its own login email.
export async function POST(request: Request) {
  try {
    verifyCsrf(request);
    await consumeRateLimit('auth:global', 120, 60);
    const body = accountEmailSchema.parse(await readJson(request, 8192));
    const result = await changeLoginEmail(request.headers, body);
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
