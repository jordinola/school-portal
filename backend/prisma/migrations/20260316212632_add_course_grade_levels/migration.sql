-- CreateTable
CREATE TABLE "course_grade_levels" (
    "id" SERIAL NOT NULL,
    "course_id" INTEGER NOT NULL,
    "grade_level_id" INTEGER NOT NULL,

    CONSTRAINT "course_grade_levels_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "course_grade_levels_course_id_grade_level_id_key" ON "course_grade_levels"("course_id", "grade_level_id");

-- AddForeignKey
ALTER TABLE "course_grade_levels" ADD CONSTRAINT "course_grade_levels_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("course_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "course_grade_levels" ADD CONSTRAINT "course_grade_levels_grade_level_id_fkey" FOREIGN KEY ("grade_level_id") REFERENCES "grade_levels"("grade_level_id") ON DELETE CASCADE ON UPDATE CASCADE;
