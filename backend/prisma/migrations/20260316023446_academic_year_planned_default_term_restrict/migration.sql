-- DropForeignKey
ALTER TABLE "classes" DROP CONSTRAINT "classes_term_id_fkey";

-- AlterTable
ALTER TABLE "academic_years" ALTER COLUMN "status" SET DEFAULT 'Planned';

-- AddForeignKey
ALTER TABLE "classes" ADD CONSTRAINT "classes_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "terms"("term_id") ON DELETE RESTRICT ON UPDATE CASCADE;
