ALTER TABLE "User" ADD COLUMN "githubId" TEXT;
CREATE UNIQUE INDEX "User_githubId_key" ON "User"("githubId");
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- Only a SHA-256 hash of each token is stored, so a database leak does not expose live sessions.
CREATE TABLE "Session" (
  "tokenHash" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Session_pkey" PRIMARY KEY ("tokenHash"),
  CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "Session_userId_idx" ON "Session"("userId");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

CREATE TABLE "PasswordReset" (
  "tokenHash" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "PasswordReset_pkey" PRIMARY KEY ("tokenHash"),
  CONSTRAINT "PasswordReset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "PasswordReset_userId_idx" ON "PasswordReset"("userId");

ALTER TABLE "LearnerProfile"
  ADD COLUMN "firstLanguage" TEXT,
  ADD COLUMN "state" JSONB,
  ADD COLUMN "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX "LearnerProfile_updatedAt_idx" ON "LearnerProfile"("updatedAt");

CREATE TABLE "Attempt" (
  "userId" TEXT NOT NULL,
  "id" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "correct" BOOLEAN NOT NULL,
  "answeredAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "Attempt_pkey" PRIMARY KEY ("userId", "id"),
  CONSTRAINT "Attempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "Attempt_answeredAt_idx" ON "Attempt"("answeredAt");

ALTER TABLE "JoinApplication"
  ALTER COLUMN "cvDriveUrl" DROP NOT NULL,
  ADD COLUMN "area" TEXT,
  ADD COLUMN "affiliation" TEXT,
  ADD COLUMN "country" TEXT,
  ADD COLUMN "contribution" TEXT;
