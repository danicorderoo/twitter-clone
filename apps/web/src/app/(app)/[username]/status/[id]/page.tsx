import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PostDetailSkeleton, PostThread } from '@/features/tweets/PostThread';

type PostParams = Promise<{ username: string; id: string }>;

export async function generateMetadata({ params }: { params: PostParams }): Promise<Metadata> {
  const { username } = await params;
  return { title: `Post by @${username}` };
}

/** Lee los params dentro del Suspense (con cacheComponents, fuera bloquearía el prerender). */
async function PostContent({ params }: { params: PostParams }) {
  const { username, id } = await params;
  return <PostThread id={id} username={username} />;
}

/**
 * Página de un post: `/:username/status/:id`. El encabezado se prerenderiza; la conversación se
 * pide en el cliente (likes, respuestas y borrados la actualizan en la caché).
 */
export default function PostPage({ params }: { params: PostParams }) {
  return (
    <>
      <header className="sticky top-0 z-10 flex items-center border-b border-border bg-background px-4 py-2">
        <h1 className="text-xl font-bold tracking-[-0.01em] font-stretch-expanded">Post</h1>
      </header>
      <Suspense fallback={<PostDetailSkeleton />}>
        <PostContent params={params} />
      </Suspense>
    </>
  );
}
