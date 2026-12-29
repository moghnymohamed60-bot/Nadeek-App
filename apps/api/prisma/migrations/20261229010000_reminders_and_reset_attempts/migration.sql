-- AlterTable
ALTER TABLE `password_resets` ADD COLUMN `attempts` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `sessions` ADD COLUMN `reminded_at` DATETIME(3) NULL;

