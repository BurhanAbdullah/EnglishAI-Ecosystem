-- Progress is stored encrypted, so it becomes text. "answered" keeps a plain count for administrators.
ALTER TABLE "LearnerProfile" ALTER COLUMN "state" TYPE TEXT USING "state"::text;
ALTER TABLE "LearnerProfile" ADD COLUMN "answered" INTEGER NOT NULL DEFAULT 0;
