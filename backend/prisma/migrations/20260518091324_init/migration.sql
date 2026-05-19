-- CreateEnum
CREATE TYPE "org_level" AS ENUM ('GROUP', 'SUBSIDIARY', 'FACTORY', 'WORKSHOP', 'OTHER');

-- CreateEnum
CREATE TYPE "data_source" AS ENUM ('AUTO', 'IMPORT', 'MANUAL', 'ESTIMATE');

-- CreateEnum
CREATE TYPE "collect_cycle" AS ENUM ('HOURLY', 'DAILY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "period_type" AS ENUM ('DAILY', 'MONTHLY', 'YEARLY');

-- CreateEnum
CREATE TYPE "record_status" AS ENUM ('DRAFT', 'PENDING', 'CONFIRMED', 'REJECTED', 'VOID');

-- CreateEnum
CREATE TYPE "correction_action" AS ENUM ('UPDATE', 'VOID');

-- CreateEnum
CREATE TYPE "alert_level" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

-- CreateEnum
CREATE TYPE "alert_status" AS ENUM ('OPEN', 'HANDLING', 'CLOSED');

-- CreateEnum
CREATE TYPE "grid_region" AS ENUM ('NORTH', 'NORTHEAST', 'EAST', 'CENTRAL', 'NORTHWEST', 'SOUTH');

-- CreateEnum
CREATE TYPE "role_code" AS ENUM ('ADMIN', 'GROUP_MANAGER', 'ORG_MANAGER', 'ENERGY_OFFICER', 'VIEWER');

-- CreateTable
CREATE TABLE "companies" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "short_name" VARCHAR(50),
    "industry_code" VARCHAR(20) NOT NULL,
    "industry_name" VARCHAR(100) NOT NULL,
    "unified_code" VARCHAR(18) NOT NULL,
    "contact" VARCHAR(50),
    "address" VARCHAR(300),
    "grid_region" "grid_region" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_units" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "parent_id" TEXT,
    "name" VARCHAR(100) NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "level" "org_level" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "org_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "measure_points" (
    "id" TEXT NOT NULL,
    "org_unit_id" TEXT NOT NULL,
    "energy_type_id" TEXT NOT NULL,
    "input_unit_id" TEXT NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "is_main_meter" BOOLEAN NOT NULL DEFAULT false,
    "data_source" "data_source" NOT NULL,
    "collect_cycle" "collect_cycle" NOT NULL,
    "meter_id" VARCHAR(50),
    "install_date" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "measure_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipment" (
    "id" TEXT NOT NULL,
    "org_unit_id" TEXT NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "equipment_type" VARCHAR(50) NOT NULL,
    "rated_power" DOUBLE PRECISION,
    "install_date" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "energy_types" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "standard_unit" VARCHAR(20) NOT NULL,
    "tce_factor_ref" DOUBLE PRECISION NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "energy_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit_conversions" (
    "id" TEXT NOT NULL,
    "energy_type_id" TEXT NOT NULL,
    "unit_code" VARCHAR(20) NOT NULL,
    "unit_name" VARCHAR(50) NOT NULL,
    "to_standard_factor" DOUBLE PRECISION NOT NULL,
    "is_custom_factor" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "unit_conversions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "energy_records" (
    "id" TEXT NOT NULL,
    "measure_point_id" TEXT NOT NULL,
    "org_unit_id" TEXT NOT NULL,
    "energy_type_id" TEXT NOT NULL,
    "period_type" "period_type" NOT NULL,
    "period" VARCHAR(10) NOT NULL,
    "raw_value" DOUBLE PRECISION NOT NULL,
    "raw_unit" VARCHAR(20) NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "unit" VARCHAR(20) NOT NULL,
    "tce_value" DOUBLE PRECISION NOT NULL,
    "data_source" "data_source" NOT NULL,
    "status" "record_status" NOT NULL DEFAULT 'PENDING',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_by" TEXT,
    "confirmed_at" TIMESTAMP(3),
    "is_void" BOOLEAN NOT NULL DEFAULT false,
    "remarks" TEXT,

    CONSTRAINT "energy_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "correction_logs" (
    "id" TEXT NOT NULL,
    "record_id" TEXT NOT NULL,
    "action" "correction_action" NOT NULL,
    "original_raw_value" DOUBLE PRECISION NOT NULL,
    "original_value" DOUBLE PRECISION NOT NULL,
    "new_raw_value" DOUBLE PRECISION,
    "new_value" DOUBLE PRECISION,
    "reason" TEXT NOT NULL,
    "corrected_by" TEXT NOT NULL,
    "corrected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "correction_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "energy_stats" (
    "id" TEXT NOT NULL,
    "org_unit_id" TEXT NOT NULL,
    "energy_type_id" TEXT NOT NULL,
    "period_type" "period_type" NOT NULL,
    "period" VARCHAR(10) NOT NULL,
    "total_value" DOUBLE PRECISION NOT NULL,
    "total_tce" DOUBLE PRECISION NOT NULL,
    "record_count" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "energy_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_values" (
    "id" TEXT NOT NULL,
    "org_unit_id" TEXT NOT NULL,
    "period_type" "period_type" NOT NULL,
    "period" VARCHAR(10) NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "product_type" VARCHAR(100),
    "status" "record_status" NOT NULL DEFAULT 'PENDING',
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "remarks" TEXT,

    CONSTRAINT "production_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_rules" (
    "id" TEXT NOT NULL,
    "org_unit_id" TEXT NOT NULL,
    "energy_type_id" TEXT NOT NULL,
    "threshold_increase" DOUBLE PRECISION NOT NULL,
    "threshold_decrease" DOUBLE PRECISION NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alert_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_records" (
    "id" TEXT NOT NULL,
    "rule_id" TEXT NOT NULL,
    "measure_point_id" TEXT,
    "org_unit_id" TEXT NOT NULL,
    "triggered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "level" "alert_level" NOT NULL,
    "description" TEXT NOT NULL,
    "status" "alert_status" NOT NULL DEFAULT 'OPEN',
    "handled_by" TEXT,
    "handled_at" TIMESTAMP(3),
    "handle_note" TEXT,

    CONSTRAINT "alert_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "password_hash" VARCHAR(200) NOT NULL,
    "real_name" VARCHAR(50) NOT NULL,
    "email" VARCHAR(100),
    "phone" VARCHAR(20),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role_code" "role_code" NOT NULL,
    "org_scope_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "companies_unified_code_key" ON "companies"("unified_code");

-- CreateIndex
CREATE UNIQUE INDEX "org_units_company_id_code_key" ON "org_units"("company_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "measure_points_org_unit_id_code_key" ON "measure_points"("org_unit_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "equipment_org_unit_id_code_key" ON "equipment"("org_unit_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "energy_types_code_key" ON "energy_types"("code");

-- CreateIndex
CREATE UNIQUE INDEX "unit_conversions_energy_type_id_unit_code_key" ON "unit_conversions"("energy_type_id", "unit_code");

-- CreateIndex
CREATE INDEX "energy_records_org_unit_id_period_idx" ON "energy_records"("org_unit_id", "period");

-- CreateIndex
CREATE INDEX "energy_records_period_energy_type_id_idx" ON "energy_records"("period", "energy_type_id");

-- CreateIndex
CREATE UNIQUE INDEX "energy_records_measure_point_id_period_type_period_key" ON "energy_records"("measure_point_id", "period_type", "period");

-- CreateIndex
CREATE INDEX "correction_logs_record_id_idx" ON "correction_logs"("record_id");

-- CreateIndex
CREATE INDEX "energy_stats_org_unit_id_period_idx" ON "energy_stats"("org_unit_id", "period");

-- CreateIndex
CREATE UNIQUE INDEX "energy_stats_org_unit_id_energy_type_id_period_type_period_key" ON "energy_stats"("org_unit_id", "energy_type_id", "period_type", "period");

-- CreateIndex
CREATE UNIQUE INDEX "production_values_org_unit_id_period_type_period_key" ON "production_values"("org_unit_id", "period_type", "period");

-- CreateIndex
CREATE UNIQUE INDEX "alert_rules_org_unit_id_energy_type_id_key" ON "alert_rules"("org_unit_id", "energy_type_id");

-- CreateIndex
CREATE INDEX "alert_records_org_unit_id_status_idx" ON "alert_records"("org_unit_id", "status");

-- CreateIndex
CREATE INDEX "alert_records_triggered_at_idx" ON "alert_records"("triggered_at");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_user_id_role_code_org_scope_id_key" ON "user_roles"("user_id", "role_code", "org_scope_id");

-- AddForeignKey
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "org_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measure_points" ADD CONSTRAINT "measure_points_org_unit_id_fkey" FOREIGN KEY ("org_unit_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measure_points" ADD CONSTRAINT "measure_points_energy_type_id_fkey" FOREIGN KEY ("energy_type_id") REFERENCES "energy_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "measure_points" ADD CONSTRAINT "measure_points_input_unit_id_fkey" FOREIGN KEY ("input_unit_id") REFERENCES "unit_conversions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipment" ADD CONSTRAINT "equipment_org_unit_id_fkey" FOREIGN KEY ("org_unit_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit_conversions" ADD CONSTRAINT "unit_conversions_energy_type_id_fkey" FOREIGN KEY ("energy_type_id") REFERENCES "energy_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "energy_records" ADD CONSTRAINT "energy_records_measure_point_id_fkey" FOREIGN KEY ("measure_point_id") REFERENCES "measure_points"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "energy_records" ADD CONSTRAINT "energy_records_org_unit_id_fkey" FOREIGN KEY ("org_unit_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "energy_records" ADD CONSTRAINT "energy_records_energy_type_id_fkey" FOREIGN KEY ("energy_type_id") REFERENCES "energy_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "correction_logs" ADD CONSTRAINT "correction_logs_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "energy_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_values" ADD CONSTRAINT "production_values_org_unit_id_fkey" FOREIGN KEY ("org_unit_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_org_unit_id_fkey" FOREIGN KEY ("org_unit_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_energy_type_id_fkey" FOREIGN KEY ("energy_type_id") REFERENCES "energy_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_records" ADD CONSTRAINT "alert_records_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "alert_rules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_records" ADD CONSTRAINT "alert_records_measure_point_id_fkey" FOREIGN KEY ("measure_point_id") REFERENCES "measure_points"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_records" ADD CONSTRAINT "alert_records_org_unit_id_fkey" FOREIGN KEY ("org_unit_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_org_scope_id_fkey" FOREIGN KEY ("org_scope_id") REFERENCES "org_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
