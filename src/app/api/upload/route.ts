import { route, type Router } from '@better-upload/server';
import { toRouteHandler } from '@better-upload/server/adapters/next';
import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { cloudflareClient } from '@/lib/cloudflare';

const router: Router = {
  client: cloudflareClient,
  bucketName: process.env.R2_BUCKET_NAME || 'rd-store',
  routes: {
    images: route({
      fileTypes: ['image/*'],
      multipleFiles: true,
      maxFiles: 4,
      onAfterSignedUrl: async () => {
        return {
          metadata: {
            publicUrl: process.env.R2_PUBLIC_URL || '',
          },
        };
      },
    }),
  },
};

const { POST: handleUpload } = toRouteHandler(router);

export async function POST(request: NextRequest): Promise<Response> {
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  return handleUpload(request);
}
