import { authorizedRequest } from '@/server/http/authorized-handler';
import { readJson } from '@/server/http/body';
import { resetFacultyPassword } from '@/server/faculty/reset-password';

export function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return authorizedRequest(request, 'faculty.update', async (actor) => {
    const { id } = await params;
    return Response.json({
      credentials: await resetFacultyPassword(actor, id, await readJson(request, 8192)),
    });
  });
}
