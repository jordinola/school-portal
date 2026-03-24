-- AlterEnum
ALTER TYPE "MaterialType" ADD VALUE 'BookPages';

-- AlterTable
ALTER TABLE "course_materials" ADD COLUMN     "external_url" VARCHAR(500),
ADD COLUMN     "notes" TEXT,
ALTER COLUMN "file_url" DROP NOT NULL;
