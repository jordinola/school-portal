/*
  Warnings:

  - You are about to drop the column `class_id` on the `attendance` table. All the data in the column will be lost.
  - You are about to drop the column `section` on the `classes` table. All the data in the column will be lost.
  - You are about to drop the column `department` on the `courses` table. All the data in the column will be lost.
  - You are about to drop the column `grade_level` on the `courses` table. All the data in the column will be lost.
  - You are about to drop the column `academic_year_id` on the `students` table. All the data in the column will be lost.
  - You are about to drop the column `current_grade_level` on the `students` table. All the data in the column will be lost.
  - You are about to drop the column `section` on the `students` table. All the data in the column will be lost.
  - You are about to drop the column `department` on the `teachers` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[enrollment_id,attendance_date]` on the table `attendance` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[department_name,school_level_id]` on the table `departments` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateEnum
CREATE TYPE "SchoolLevelType" AS ENUM ('Initial', 'Primary', 'Secondary');

-- CreateEnum
CREATE TYPE "GradeLevelHistoryStatus" AS ENUM ('InProgress', 'Promoted', 'Retained', 'Transferred', 'Graduated');

-- DropForeignKey
ALTER TABLE "attendance" DROP CONSTRAINT "attendance_class_id_fkey";

-- DropForeignKey
ALTER TABLE "students" DROP CONSTRAINT "students_academic_year_id_fkey";

-- DropIndex
DROP INDEX "attendance_enrollment_id_class_id_attendance_date_key";

-- DropIndex
DROP INDEX "departments_department_name_key";

-- AlterTable
ALTER TABLE "attendance" DROP COLUMN "class_id";

-- AlterTable
ALTER TABLE "classes" DROP COLUMN "section",
ADD COLUMN     "section_id" INTEGER;

-- AlterTable
ALTER TABLE "courses" DROP COLUMN "department",
DROP COLUMN "grade_level",
ADD COLUMN     "department_id" INTEGER,
ADD COLUMN     "school_level_id" INTEGER;

-- AlterTable
ALTER TABLE "departments" ADD COLUMN     "school_level_id" INTEGER;

-- AlterTable
ALTER TABLE "students" DROP COLUMN "academic_year_id",
DROP COLUMN "current_grade_level",
DROP COLUMN "section";

-- AlterTable
ALTER TABLE "teachers" DROP COLUMN "department",
ADD COLUMN     "department_id" INTEGER,
ADD COLUMN     "school_level_id" INTEGER;

-- CreateTable
CREATE TABLE "school_levels" (
    "school_level_id" SERIAL NOT NULL,
    "type" "SchoolLevelType" NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,

    CONSTRAINT "school_levels_pkey" PRIMARY KEY ("school_level_id")
);

-- CreateTable
CREATE TABLE "grade_levels" (
    "grade_level_id" SERIAL NOT NULL,
    "school_level_id" INTEGER NOT NULL,
    "level_number" INTEGER NOT NULL,
    "level_name" VARCHAR(50) NOT NULL,

    CONSTRAINT "grade_levels_pkey" PRIMARY KEY ("grade_level_id")
);

-- CreateTable
CREATE TABLE "sections" (
    "section_id" SERIAL NOT NULL,
    "grade_level_id" INTEGER NOT NULL,
    "academic_year_id" INTEGER NOT NULL,
    "section_name" VARCHAR(50) NOT NULL,
    "tutor_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("section_id")
);

-- CreateTable
CREATE TABLE "student_grade_level_history" (
    "history_id" SERIAL NOT NULL,
    "student_id" INTEGER NOT NULL,
    "section_id" INTEGER NOT NULL,
    "academic_year_id" INTEGER NOT NULL,
    "status" "GradeLevelHistoryStatus" NOT NULL DEFAULT 'InProgress',
    "promotion_date" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_grade_level_history_pkey" PRIMARY KEY ("history_id")
);

-- CreateTable
CREATE TABLE "period_grades" (
    "period_grade_id" SERIAL NOT NULL,
    "enrollment_id" INTEGER NOT NULL,
    "term_id" INTEGER NOT NULL,
    "numeric_grade" DECIMAL(5,2) NOT NULL,
    "letter_grade" VARCHAR(5),
    "notes" TEXT,
    "graded_by" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "period_grades_pkey" PRIMARY KEY ("period_grade_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "school_levels_type_key" ON "school_levels"("type");

-- CreateIndex
CREATE UNIQUE INDEX "grade_levels_school_level_id_level_number_key" ON "grade_levels"("school_level_id", "level_number");

-- CreateIndex
CREATE INDEX "sections_tutor_id_idx" ON "sections"("tutor_id");

-- CreateIndex
CREATE UNIQUE INDEX "sections_grade_level_id_academic_year_id_section_name_key" ON "sections"("grade_level_id", "academic_year_id", "section_name");

-- CreateIndex
CREATE UNIQUE INDEX "student_grade_level_history_student_id_academic_year_id_key" ON "student_grade_level_history"("student_id", "academic_year_id");

-- CreateIndex
CREATE INDEX "period_grades_term_id_idx" ON "period_grades"("term_id");

-- CreateIndex
CREATE UNIQUE INDEX "period_grades_enrollment_id_term_id_key" ON "period_grades"("enrollment_id", "term_id");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_enrollment_id_attendance_date_key" ON "attendance"("enrollment_id", "attendance_date");

-- CreateIndex
CREATE UNIQUE INDEX "departments_department_name_school_level_id_key" ON "departments"("department_name", "school_level_id");

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_school_level_id_fkey" FOREIGN KEY ("school_level_id") REFERENCES "school_levels"("school_level_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("department_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_school_level_id_fkey" FOREIGN KEY ("school_level_id") REFERENCES "school_levels"("school_level_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_school_level_id_fkey" FOREIGN KEY ("school_level_id") REFERENCES "school_levels"("school_level_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("department_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_levels" ADD CONSTRAINT "grade_levels_school_level_id_fkey" FOREIGN KEY ("school_level_id") REFERENCES "school_levels"("school_level_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "grade_levels"("grade_level_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("academic_year_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_tutor_id_fkey" FOREIGN KEY ("tutor_id") REFERENCES "teachers"("teacher_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_grade_level_history" ADD CONSTRAINT "student_grade_level_history_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("student_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_grade_level_history" ADD CONSTRAINT "student_grade_level_history_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("section_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_grade_level_history" ADD CONSTRAINT "student_grade_level_history_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("academic_year_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period_grades" ADD CONSTRAINT "period_grades_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("enrollment_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period_grades" ADD CONSTRAINT "period_grades_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "terms"("term_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period_grades" ADD CONSTRAINT "period_grades_graded_by_fkey" FOREIGN KEY ("graded_by") REFERENCES "teachers"("teacher_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classes" ADD CONSTRAINT "classes_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("section_id") ON DELETE SET NULL ON UPDATE CASCADE;
