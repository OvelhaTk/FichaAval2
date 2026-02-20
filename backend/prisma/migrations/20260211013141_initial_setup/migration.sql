-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'SUPPLIES', 'PURCHASING', 'FINANCE');

-- CreateEnum
CREATE TYPE "RecordStatus" AS ENUM ('NEW', 'EVALUATED_SUPPLIES', 'EVALUATED_PURCHASING', 'EVALUATED_FINANCE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FinalClassification" AS ENUM ('CONFORMING', 'CONFORMING_WITH_RESERVATIONS', 'NON_CONFORMING');

-- CreateEnum
CREATE TYPE "EvaluationStage" AS ENUM ('SUPPLIES', 'PURCHASING', 'FINANCE');

-- CreateEnum
CREATE TYPE "FieldType" AS ENUM ('SHORT_TEXT', 'LONG_TEXT', 'NUMERIC', 'RATING_SCALE', 'DROPDOWN_SINGLE', 'DROPDOWN_MULTI', 'CHECKBOX', 'DATE', 'FILE_UPLOAD', 'CALCULATED', 'CONDITIONAL');

-- CreateEnum
CREATE TYPE "IncidentSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "PeriodType" AS ENUM ('WEEKLY', 'MONTHLY', 'QUARTERLY');

-- CreateTable
CREATE TABLE "tenants" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "trade_name" VARCHAR(255),
    "cnpj" VARCHAR(18),
    "logo" TEXT,
    "primary_color" VARCHAR(7) DEFAULT '#1E40AF',
    "secondary_color" VARCHAR(7) DEFAULT '#1E3A5F',
    "address" TEXT,
    "phone" VARCHAR(20),
    "email" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "username" VARCHAR(100) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "full_name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255),
    "role" "UserRole" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "login_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "last_login_at" TIMESTAMP(3),
    "last_activity_at" TIMESTAMP(3),
    "password_changed_at" TIMESTAMP(3),
    "must_change_password" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "cnpj" VARCHAR(18) NOT NULL,
    "legal_name" VARCHAR(255) NOT NULL,
    "trade_name" VARCHAR(255),
    "state_reg" VARCHAR(50),
    "address" TEXT,
    "city" VARCHAR(100),
    "state" VARCHAR(2),
    "zip_code" VARCHAR(10),
    "phone" VARCHAR(20),
    "email" VARCHAR(255),
    "contact_name" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_records" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "created_by_id" UUID NOT NULL,
    "invoice_number" VARCHAR(50) NOT NULL,
    "delivery_date" DATE NOT NULL,
    "purchase_order" VARCHAR(100),
    "contract_reference" VARCHAR(100),
    "status" "RecordStatus" NOT NULL DEFAULT 'NEW',
    "final_classification" "FinalClassification",
    "form_schema_id" UUID NOT NULL,
    "frozen_form_schema" JSONB NOT NULL,
    "integrity_hash" VARCHAR(512),
    "is_locked" BOOLEAN NOT NULL DEFAULT false,
    "locked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "evaluation_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stage_evaluations" (
    "id" UUID NOT NULL,
    "evaluation_record_id" UUID NOT NULL,
    "stage" "EvaluationStage" NOT NULL,
    "evaluator_id" UUID NOT NULL,
    "responses" JSONB NOT NULL DEFAULT '{}',
    "average_score" DOUBLE PRECISION,
    "observations" TEXT,
    "is_complete" BOOLEAN NOT NULL DEFAULT false,
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "stage_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_schemas" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "schema" JSONB NOT NULL,
    "styles" JSONB DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "form_schemas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_sections" (
    "id" UUID NOT NULL,
    "form_schema_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_collapsible" BOOLEAN NOT NULL DEFAULT false,
    "styles" JSONB DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "form_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_fields" (
    "id" UUID NOT NULL,
    "form_schema_id" UUID NOT NULL,
    "section_id" UUID,
    "field_key" VARCHAR(100) NOT NULL,
    "label" VARCHAR(255) NOT NULL,
    "field_type" "FieldType" NOT NULL,
    "placeholder" VARCHAR(255),
    "help_text" TEXT,
    "default_value" TEXT,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "config" JSONB DEFAULT '{}',
    "visible_supplies" BOOLEAN NOT NULL DEFAULT true,
    "visible_purchasing" BOOLEAN NOT NULL DEFAULT true,
    "visible_finance" BOOLEAN NOT NULL DEFAULT true,
    "editable_supplies" BOOLEAN NOT NULL DEFAULT false,
    "editable_purchasing" BOOLEAN NOT NULL DEFAULT false,
    "editable_finance" BOOLEAN NOT NULL DEFAULT false,
    "conditional_rules" JSONB DEFAULT '[]',
    "styles" JSONB DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "form_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_templates" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "schema" JSONB NOT NULL,
    "styles" JSONB DEFAULT '{}',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "form_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" UUID NOT NULL,
    "evaluation_record_id" UUID NOT NULL,
    "stage" "EvaluationStage" NOT NULL,
    "file_name" VARCHAR(255) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "file_size" INTEGER NOT NULL,
    "file_path" VARCHAR(500) NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidents" (
    "id" UUID NOT NULL,
    "evaluation_record_id" UUID NOT NULL,
    "stage" "EvaluationStage" NOT NULL,
    "type" VARCHAR(100) NOT NULL,
    "severity" "IncidentSeverity" NOT NULL DEFAULT 'LOW',
    "description" TEXT NOT NULL,
    "reported_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "record_comments" (
    "id" UUID NOT NULL,
    "evaluation_record_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "stage" "EvaluationStage" NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "record_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deleted_records" (
    "id" UUID NOT NULL,
    "evaluation_record_id" UUID NOT NULL,
    "deleted_by_id" UUID NOT NULL,
    "stage" "EvaluationStage",
    "reason" TEXT,
    "original_data" JSONB NOT NULL,
    "deleted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "restored_at" TIMESTAMP(3),
    "restored_by_id" UUID,

    CONSTRAINT "deleted_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "user_id" UUID,
    "action" VARCHAR(100) NOT NULL,
    "entity" VARCHAR(100) NOT NULL,
    "entity_id" UUID,
    "old_data" JSONB,
    "new_data" JSONB,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_metrics" (
    "id" UUID NOT NULL,
    "supplier_id" UUID NOT NULL,
    "period" VARCHAR(20) NOT NULL,
    "period_type" "PeriodType" NOT NULL,
    "average_score" DOUBLE PRECISION NOT NULL,
    "evaluation_count" INTEGER NOT NULL,
    "incident_count" INTEGER NOT NULL DEFAULT 0,
    "critical_incidents" INTEGER NOT NULL DEFAULT 0,
    "conforming_count" INTEGER NOT NULL DEFAULT 0,
    "non_conforming_count" INTEGER NOT NULL DEFAULT 0,
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_metrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "key" VARCHAR(100) NOT NULL,
    "value" JSONB NOT NULL,
    "group" VARCHAR(50) NOT NULL DEFAULT 'general',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token" VARCHAR(500) NOT NULL,
    "ip_address" VARCHAR(45),
    "user_agent" VARCHAR(500),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "last_activity" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cnpj_registry" (
    "id" UUID NOT NULL,
    "cnpj" VARCHAR(14) NOT NULL,
    "legal_name" VARCHAR(255) NOT NULL,
    "trade_name" VARCHAR(255),
    "status" VARCHAR(50),
    "company_type" VARCHAR(100),
    "address" TEXT,
    "neighborhood" VARCHAR(100),
    "city" VARCHAR(100),
    "state" VARCHAR(2),
    "zip_code" VARCHAR(10),
    "phone" VARCHAR(30),
    "email" VARCHAR(255),
    "main_activity" TEXT,
    "secondary_activities" TEXT,
    "open_date" VARCHAR(10),
    "capital_stock" DOUBLE PRECISION,
    "legal_nature" VARCHAR(255),
    "federative_entity" VARCHAR(100),
    "api_source" VARCHAR(50) NOT NULL,
    "raw_data" JSONB,
    "hit_count" INTEGER NOT NULL DEFAULT 1,
    "last_queried_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "needs_refresh" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cnpj_registry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_cnpj_key" ON "tenants"("cnpj");

-- CreateIndex
CREATE INDEX "users_tenant_id_idx" ON "users"("tenant_id");

-- CreateIndex
CREATE INDEX "users_role_idx" ON "users"("role");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_username_key" ON "users"("tenant_id", "username");

-- CreateIndex
CREATE INDEX "suppliers_tenant_id_idx" ON "suppliers"("tenant_id");

-- CreateIndex
CREATE INDEX "suppliers_cnpj_idx" ON "suppliers"("cnpj");

-- CreateIndex
CREATE UNIQUE INDEX "suppliers_tenant_id_cnpj_key" ON "suppliers"("tenant_id", "cnpj");

-- CreateIndex
CREATE INDEX "evaluation_records_tenant_id_idx" ON "evaluation_records"("tenant_id");

-- CreateIndex
CREATE INDEX "evaluation_records_status_idx" ON "evaluation_records"("status");

-- CreateIndex
CREATE INDEX "evaluation_records_supplier_id_idx" ON "evaluation_records"("supplier_id");

-- CreateIndex
CREATE INDEX "evaluation_records_created_at_idx" ON "evaluation_records"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "evaluation_records_tenant_id_supplier_id_invoice_number_key" ON "evaluation_records"("tenant_id", "supplier_id", "invoice_number");

-- CreateIndex
CREATE INDEX "stage_evaluations_stage_idx" ON "stage_evaluations"("stage");

-- CreateIndex
CREATE INDEX "stage_evaluations_evaluator_id_idx" ON "stage_evaluations"("evaluator_id");

-- CreateIndex
CREATE UNIQUE INDEX "stage_evaluations_evaluation_record_id_stage_key" ON "stage_evaluations"("evaluation_record_id", "stage");

-- CreateIndex
CREATE INDEX "form_schemas_tenant_id_idx" ON "form_schemas"("tenant_id");

-- CreateIndex
CREATE INDEX "form_schemas_is_active_idx" ON "form_schemas"("is_active");

-- CreateIndex
CREATE INDEX "form_sections_form_schema_id_idx" ON "form_sections"("form_schema_id");

-- CreateIndex
CREATE INDEX "form_fields_form_schema_id_idx" ON "form_fields"("form_schema_id");

-- CreateIndex
CREATE INDEX "form_fields_section_id_idx" ON "form_fields"("section_id");

-- CreateIndex
CREATE UNIQUE INDEX "form_fields_form_schema_id_field_key_key" ON "form_fields"("form_schema_id", "field_key");

-- CreateIndex
CREATE INDEX "form_templates_tenant_id_idx" ON "form_templates"("tenant_id");

-- CreateIndex
CREATE INDEX "attachments_evaluation_record_id_idx" ON "attachments"("evaluation_record_id");

-- CreateIndex
CREATE INDEX "incidents_evaluation_record_id_idx" ON "incidents"("evaluation_record_id");

-- CreateIndex
CREATE INDEX "incidents_type_idx" ON "incidents"("type");

-- CreateIndex
CREATE INDEX "incidents_severity_idx" ON "incidents"("severity");

-- CreateIndex
CREATE INDEX "record_comments_evaluation_record_id_idx" ON "record_comments"("evaluation_record_id");

-- CreateIndex
CREATE INDEX "deleted_records_evaluation_record_id_idx" ON "deleted_records"("evaluation_record_id");

-- CreateIndex
CREATE INDEX "deleted_records_deleted_by_id_idx" ON "deleted_records"("deleted_by_id");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_entity_id_idx" ON "audit_logs"("entity", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "supplier_metrics_supplier_id_idx" ON "supplier_metrics"("supplier_id");

-- CreateIndex
CREATE INDEX "supplier_metrics_period_idx" ON "supplier_metrics"("period");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_metrics_supplier_id_period_period_type_key" ON "supplier_metrics"("supplier_id", "period", "period_type");

-- CreateIndex
CREATE INDEX "system_settings_tenant_id_idx" ON "system_settings"("tenant_id");

-- CreateIndex
CREATE INDEX "system_settings_group_idx" ON "system_settings"("group");

-- CreateIndex
CREATE UNIQUE INDEX "system_settings_tenant_id_key_key" ON "system_settings"("tenant_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "user_sessions_token_key" ON "user_sessions"("token");

-- CreateIndex
CREATE INDEX "user_sessions_user_id_idx" ON "user_sessions"("user_id");

-- CreateIndex
CREATE INDEX "user_sessions_token_idx" ON "user_sessions"("token");

-- CreateIndex
CREATE INDEX "user_sessions_is_active_idx" ON "user_sessions"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "cnpj_registry_cnpj_key" ON "cnpj_registry"("cnpj");

-- CreateIndex
CREATE INDEX "cnpj_registry_cnpj_idx" ON "cnpj_registry"("cnpj");

-- CreateIndex
CREATE INDEX "cnpj_registry_legal_name_idx" ON "cnpj_registry"("legal_name");

-- CreateIndex
CREATE INDEX "cnpj_registry_city_state_idx" ON "cnpj_registry"("city", "state");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppliers" ADD CONSTRAINT "suppliers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_records" ADD CONSTRAINT "evaluation_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_records" ADD CONSTRAINT "evaluation_records_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_records" ADD CONSTRAINT "evaluation_records_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_records" ADD CONSTRAINT "evaluation_records_form_schema_id_fkey" FOREIGN KEY ("form_schema_id") REFERENCES "form_schemas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_evaluations" ADD CONSTRAINT "stage_evaluations_evaluation_record_id_fkey" FOREIGN KEY ("evaluation_record_id") REFERENCES "evaluation_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_evaluations" ADD CONSTRAINT "stage_eval_supplies_user" FOREIGN KEY ("evaluator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_evaluations" ADD CONSTRAINT "stage_eval_purchasing_user" FOREIGN KEY ("evaluator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stage_evaluations" ADD CONSTRAINT "stage_eval_finance_user" FOREIGN KEY ("evaluator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_schemas" ADD CONSTRAINT "form_schemas_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_sections" ADD CONSTRAINT "form_sections_form_schema_id_fkey" FOREIGN KEY ("form_schema_id") REFERENCES "form_schemas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_fields" ADD CONSTRAINT "form_fields_form_schema_id_fkey" FOREIGN KEY ("form_schema_id") REFERENCES "form_schemas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_fields" ADD CONSTRAINT "form_fields_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "form_sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_templates" ADD CONSTRAINT "form_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_evaluation_record_id_fkey" FOREIGN KEY ("evaluation_record_id") REFERENCES "evaluation_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_evaluation_record_id_fkey" FOREIGN KEY ("evaluation_record_id") REFERENCES "evaluation_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "record_comments" ADD CONSTRAINT "record_comments_evaluation_record_id_fkey" FOREIGN KEY ("evaluation_record_id") REFERENCES "evaluation_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "record_comments" ADD CONSTRAINT "record_comments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deleted_records" ADD CONSTRAINT "deleted_records_evaluation_record_id_fkey" FOREIGN KEY ("evaluation_record_id") REFERENCES "evaluation_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deleted_records" ADD CONSTRAINT "deleted_records_deleted_by_id_fkey" FOREIGN KEY ("deleted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
