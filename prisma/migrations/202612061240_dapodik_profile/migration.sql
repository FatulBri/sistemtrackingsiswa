ALTER TABLE "Student"
ADD COLUMN "nisn" TEXT,
ADD COLUMN "noKK" TEXT,
ADD COLUMN "religion" TEXT,
ADD COLUMN "citizenship" TEXT NOT NULL DEFAULT 'WNI',
ADD COLUMN "familyStatus" TEXT,
ADD COLUMN "childOrder" INTEGER,
ADD COLUMN "siblingsCount" INTEGER,
ADD COLUMN "livingWith" TEXT,
ADD COLUMN "transportation" TEXT,
ADD COLUMN "distanceToSchool" DOUBLE PRECISION,
ADD COLUMN "disability" TEXT,
ADD COLUMN "isKipRecipient" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "kipNumber" TEXT;

ALTER TABLE "Guardian"
ADD COLUMN "nik" TEXT,
ADD COLUMN "birthYear" INTEGER,
ADD COLUMN "education" TEXT,
ADD COLUMN "income" TEXT;

CREATE UNIQUE INDEX "Student_nisn_key" ON "Student"("nisn");
