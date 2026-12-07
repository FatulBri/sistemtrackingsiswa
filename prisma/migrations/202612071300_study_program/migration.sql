CREATE TYPE "StudyProgram" AS ENUM ('PAKET_A', 'PAKET_B', 'PAKET_C');

ALTER TABLE "Registration"
ADD COLUMN "program" "StudyProgram";
