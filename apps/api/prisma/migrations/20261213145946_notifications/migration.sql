-- CreateEnum
CREATE TYPE "notification_type" AS ENUM ('like', 'reply', 'follow');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "notifications_read_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "type" "notification_type" NOT NULL,
    "recipient_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "tweet_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: una notificación por like (actora + post), por follow (actora + destinataria, sin
-- post) y por respuesta. NULLS NOT DISTINCT (Postgres 15+): sin él, dos follows con tweet_id null
-- no chocarían. El esquema lo declara como @@unique para que Prisma no lo borre.
CREATE UNIQUE INDEX "notifications_once" ON "notifications"("type", "actor_id", "recipient_id", "tweet_id") NULLS NOT DISTINCT;

-- CreateIndex
CREATE INDEX "notifications_recipient_id_created_at_id_idx" ON "notifications"("recipient_id", "created_at" DESC, "id");

-- CreateIndex
CREATE INDEX "notifications_actor_id_idx" ON "notifications"("actor_id");

-- CreateIndex
CREATE INDEX "notifications_tweet_id_idx" ON "notifications"("tweet_id");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tweet_id_fkey" FOREIGN KEY ("tweet_id") REFERENCES "tweets"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Notificaciones de lo que ya existe, sin las propias y con la fecha de cada like, respuesta o
-- follow. Como notifications_read_at arranca en now(), quedan todas leídas.
INSERT INTO "notifications" ("id", "type", "recipient_id", "actor_id", "tweet_id", "created_at")
SELECT gen_random_uuid(), 'like'::"notification_type", t."author_id", l."user_id", l."tweet_id", l."created_at"
FROM "likes" l JOIN "tweets" t ON t."id" = l."tweet_id"
WHERE t."author_id" <> l."user_id"
UNION ALL
SELECT gen_random_uuid(), 'reply'::"notification_type", p."author_id", r."author_id", r."id", r."created_at"
FROM "tweets" r JOIN "tweets" p ON p."id" = r."reply_to_id"
WHERE p."author_id" <> r."author_id"
UNION ALL
SELECT gen_random_uuid(), 'follow'::"notification_type", f."following_id", f."follower_id", NULL, f."created_at"
FROM "follows" f;
