-- AlterTable
ALTER TABLE "tweets" ADD COLUMN     "reply_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reply_to_id" UUID;

-- CreateIndex
CREATE INDEX "tweets_reply_to_id_created_at_id_idx" ON "tweets"("reply_to_id", "created_at", "id");

-- AddForeignKey
ALTER TABLE "tweets" ADD CONSTRAINT "tweets_reply_to_id_fkey" FOREIGN KEY ("reply_to_id") REFERENCES "tweets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
