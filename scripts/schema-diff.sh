#!/bin/bash
# Schema diff checker — compares Prisma schema with schema.sql
# Reports missing tables, columns, and mismatches

echo "=== Schema Diff Report ==="
echo ""

# Check new tables
echo "--- New tables (in Prisma, missing from schema.sql) ---"
for table in "provinces" "communes" "kinship_terms"; do
  if ! grep -qi "CREATE TABLE.*$table" docs/schema.sql 2>/dev/null; then
    echo "MISSING TABLE: $table"
  fi
done

# Check persons columns missing from CREATE TABLE + ALTER TABLE
echo ""
echo "--- Persons columns (in Prisma, missing from schema.sql) ---"
for col in "lunar_birth_year" "lunar_birth_is_leap_month" "lunar_death_year" "lunar_death_is_leap_month" "birth_province_id" "birth_commune_id" "residence_province_id" "residence_commune_id"; do
  if ! grep -qi "$col" docs/schema.sql 2>/dev/null; then
    echo "MISSING COLUMN: persons.$col"
  fi
done

# Check RLS for new tables
echo ""
echo "--- RLS policies (in Prisma, missing from schema.sql) ---"
for tbl in "provinces" "communes" "kinship_terms"; do
  if ! grep -qi "ALTER TABLE.*$tbl.*ENABLE ROW LEVEL SECURITY" docs/schema.sql 2>/dev/null; then
    echo "MISSING RLS ENABLE: $tbl"
  fi
done
