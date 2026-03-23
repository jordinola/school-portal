-- Step 1: add nullable column
ALTER TABLE "classes" ADD COLUMN "academic_year_id" INTEGER;

-- Step 2: populate from term → academic year join
UPDATE "classes"
  SET "academic_year_id" = (
    SELECT "academic_year_id" FROM "terms"
    WHERE "terms"."term_id" = "classes"."term_id"
  );

-- Step 3: pre-flight guard — abort if any row could not be mapped
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "classes" WHERE "academic_year_id" IS NULL) THEN
    RAISE EXCEPTION 'Migration aborted: some classes have orphaned term_id with no matching academic_year';
  END IF;
END $$;

-- Step 4: apply NOT NULL
ALTER TABLE "classes" ALTER COLUMN "academic_year_id" SET NOT NULL;

-- Step 5: foreign key constraint
ALTER TABLE "classes"
  ADD CONSTRAINT "classes_academic_year_id_fkey"
  FOREIGN KEY ("academic_year_id")
  REFERENCES "academic_years"("academic_year_id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Step 6: unique index
CREATE UNIQUE INDEX "classes_course_id_section_id_academic_year_id_key"
  ON "classes"("course_id", "section_id", "academic_year_id");

-- Step 7: drop old FK constraint and column
ALTER TABLE "classes" DROP CONSTRAINT IF EXISTS "classes_term_id_fkey";
ALTER TABLE "classes" DROP COLUMN "term_id";
