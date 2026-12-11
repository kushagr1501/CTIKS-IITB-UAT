-- Set only while an administrator-issued temporary password is waiting to be replaced.
ALTER TABLE "accounts" ADD COLUMN "temporaryPasswordExpiresAt" TIMESTAMPTZ(3);
