-- Codegeist 2026: pseudonymous case reference for the Forge app (e.g. "DBD-12")
ALTER TABLE "Child" ADD COLUMN "externalRef" TEXT;
CREATE UNIQUE INDEX "Child_externalRef_key" ON "Child"("externalRef");
