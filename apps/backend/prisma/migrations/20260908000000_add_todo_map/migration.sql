ALTER TABLE "todos"
ADD COLUMN "parentId" TEXT,
ADD COLUMN "positionX" INTEGER NOT NULL DEFAULT 80,
ADD COLUMN "positionY" INTEGER NOT NULL DEFAULT 80;

CREATE INDEX "todos_userId_parentId_idx" ON "todos"("userId", "parentId");

ALTER TABLE "todos"
ADD CONSTRAINT "todos_parentId_fkey"
FOREIGN KEY ("parentId") REFERENCES "todos"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
