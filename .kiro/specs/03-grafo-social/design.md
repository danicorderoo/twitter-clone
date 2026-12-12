# Diseño — 03 Grafo social

## Idempotencia y contadores

```ts
// social.service.ts (follow)
return this.prisma.$transaction(async (tx) => {
  const { count } = await tx.follow.createMany({
    data: [{ followerId: me, followingId: target.id }],
    skipDuplicates: true, // ON CONFLICT DO NOTHING
  });
  if (count === 1) {
    // solo si la relación cambió
    await tx.user.update({ where: { id: me }, data: { followingCount: { increment: 1 } } });
    await tx.user.update({ where: { id: target.id }, data: { followerCount: { increment: 1 } } });
  }
  const { followerCount } = await tx.user.findUniqueOrThrow({
    where: { id: target.id },
    select: { followerCount: true },
  });
  return { following: true, followerCount };
});
```

- Unfollow: `deleteMany` y decrementar solo si `count === 1`.
- Like/unlike: mismo patrón sobre `Like` y `Tweet.likeCount`.
- `createMany` + `skipDuplicates` evita el `P2002` en carreras; el `@@id` compuesto garantiza la unicidad en la base.

## Listas

`Follow` ordenado por `(createdAt DESC, followerId|followingId DESC)` con cursor; respuesta `Page<UserSummary>` con `followedByMe` (consulta en lote con `IN`).

## Web

- `features/social/FollowButton.tsx` y `features/tweets/LikeButton.tsx`: `useMutation` con `onMutate` (actualiza caché de perfil, timeline y listas), `onError` (rollback + toast), `onSettled` (invalidate). Botón deshabilitado mientras `isPending`.
- `app/(app)/[username]/followers/page.tsx` y `following/page.tsx`: lista con `UserRow` y scroll infinito.
- `data-testid`: `follow-button`, `like-button`, `like-count`, `followers-link`, `following-link`, `user-row`.

## Tests

- Integración: follow/unfollow (contadores, repetición, paralelo con `Promise.all`, a sí mismo, inexistente); like/unlike (idem); listas (orden, paginación, `followedByMe`).
- Front: follow optimista y rollback ante error (MSW 500); like optimista.
