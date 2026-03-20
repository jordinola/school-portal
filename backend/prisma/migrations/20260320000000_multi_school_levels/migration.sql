-- CreateTable
CREATE TABLE "department_school_levels" (
    "id" SERIAL NOT NULL,
    "department_id" INTEGER NOT NULL,
    "school_level_id" INTEGER NOT NULL,

    CONSTRAINT "department_school_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_school_levels" (
    "id" SERIAL NOT NULL,
    "course_id" INTEGER NOT NULL,
    "school_level_id" INTEGER NOT NULL,

    CONSTRAINT "course_school_levels_pkey" PRIMARY KEY ("id")
);

-- Pre-merge: capture dept 2 (Mathematics, school_level_id=3) into junction for dept 1 before deleting dept 2
INSERT INTO "department_school_levels" ("department_id", "school_level_id")
SELECT 1, "school_level_id"
FROM "departments"
WHERE "department_id" = 2 AND "school_level_id" IS NOT NULL;

-- Reassign courses from dept 2 to dept 1 (the keeper)
UPDATE "courses" SET "department_id" = 1 WHERE "department_id" = 2;

-- Reassign teachers from dept 2 to dept 1
UPDATE "teachers" SET "department_id" = 1 WHERE "department_id" = 2;

-- Delete duplicate Mathematics department (dept 2)
DELETE FROM "departments" WHERE "department_id" = 2;

-- Seed: migrate remaining department school level FK data (excluding already-merged dept 2)
INSERT INTO "department_school_levels" ("department_id", "school_level_id")
SELECT "department_id", "school_level_id"
FROM "departments"
WHERE "school_level_id" IS NOT NULL
ON CONFLICT DO NOTHING;

-- Seed: migrate existing course school level FK data
INSERT INTO "course_school_levels" ("course_id", "school_level_id")
SELECT "course_id", "school_level_id"
FROM "courses"
WHERE "school_level_id" IS NOT NULL;

-- DropForeignKey
ALTER TABLE "departments" DROP CONSTRAINT "departments_school_level_id_fkey";

-- DropForeignKey
ALTER TABLE "courses" DROP CONSTRAINT "courses_school_level_id_fkey";

-- DropIndex (old compound unique on departments)
DROP INDEX "departments_department_name_school_level_id_key";

-- AlterTable: drop old FK column from departments
ALTER TABLE "departments" DROP COLUMN "school_level_id";

-- AlterTable: drop old FK column from courses
ALTER TABLE "courses" DROP COLUMN "school_level_id";

-- CreateIndex: new global unique on department name
CREATE UNIQUE INDEX "departments_department_name_key" ON "departments"("department_name");

-- CreateIndex
CREATE UNIQUE INDEX "department_school_levels_department_id_school_level_id_key" ON "department_school_levels"("department_id", "school_level_id");

-- CreateIndex
CREATE UNIQUE INDEX "course_school_levels_course_id_school_level_id_key" ON "course_school_levels"("course_id", "school_level_id");

-- AddForeignKey
ALTER TABLE "department_school_levels" ADD CONSTRAINT "department_school_levels_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("department_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "department_school_levels" ADD CONSTRAINT "department_school_levels_school_level_id_fkey" FOREIGN KEY ("school_level_id") REFERENCES "school_levels"("school_level_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_school_levels" ADD CONSTRAINT "course_school_levels_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("course_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_school_levels" ADD CONSTRAINT "course_school_levels_school_level_id_fkey" FOREIGN KEY ("school_level_id") REFERENCES "school_levels"("school_level_id") ON DELETE CASCADE ON UPDATE CASCADE;
