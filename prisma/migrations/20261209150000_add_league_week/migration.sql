-- CreateTable
CREATE TABLE "league_week" (
    "weekStart" TIMESTAMP(3) NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "league_week_pkey" PRIMARY KEY ("weekStart")
);

-- Backfill: anggap minggu berjalan sudah ditangani. Tanpa ini, request pertama
-- setelah deploy akan mereset minggu ini sekali lagi (goldWins ganda / turun
-- divisi massal) bila reset minggu ini sebenarnya sudah jalan. Konsekuensinya:
-- bila migrasi dijalankan SEBELUM reset minggu ini sempat jalan, reset minggu
-- ini dilewati sekali (sama dengan perilaku bug lama); minggu depan normal.
INSERT INTO "league_week" ("weekStart")
VALUES (date_trunc('week', timezone('UTC', now())));
