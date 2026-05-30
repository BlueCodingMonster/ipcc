#!/bin/bash
# API 业务流验证脚本
# Usage: bash prisma/verify-api.sh

BASE="http://localhost:3000/api"

# Get admin token
ADMIN_TOKEN=$(curl -s -X POST "$BASE/auth/login" -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"Admin@2026!"}' | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
echo "=== 1. AUTH ==="
echo "Admin token: ${ADMIN_TOKEN:0:30}..."

# Get org units
ORGS=$(curl -s "$BASE/org-units" -H "Authorization: Bearer $ADMIN_TOKEN")
ORG_COUNT=$(echo "$ORGS" | grep -o '"id"' | wc -l)
echo "Org units: $ORG_COUNT"

# Get root org ID (集团本部)
ROOT_ID=$(echo "$ORGS" | grep -o '"id":"[^"]*"' | head -1 | cut -d'"' -f4)
echo "Root org ID: $ROOT_ID"

# Get BJ factory ID
BJ_ID=$(curl -s "$BASE/org-units" -H "Authorization: Bearer $ADMIN_TOKEN" | grep -o '"code":"BJ-FACTORY","id":"[^"]*"' | grep -o '"id":"[^"]*"' | cut -d'"' -f4)
echo "北京工厂 ID: $BJ_ID"

echo ""
echo "=== 2. ENERGY RECORDS ==="
RECORDS=$(curl -s "$BASE/energy-records?orgUnitId=$BJ_ID&period=2025-06&periodType=MONTHLY" -H "Authorization: Bearer $ADMIN_TOKEN")
REC_COUNT=$(echo "$RECORDS" | grep -o '"id"' | wc -l)
echo "北京工厂 2025-06 records: $REC_COUNT"

echo ""
echo "=== 3. ENERGY ANALYSIS ==="
OVERVIEW=$(curl -s "$BASE/energy-analysis/overview?orgUnitId=$ROOT_ID&includeChildren=true" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Overview: $(echo $OVERVIEW | head -c 200)"

TREND=$(curl -s "$BASE/energy-analysis/trend?orgUnitId=$BJ_ID&periodType=MONTHLY&periodStart=2025-01&periodEnd=2025-06&energyTypeId=" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Trend data points: $(echo $TREND | grep -o '"period"' | wc -l)"

RANKING=$(curl -s "$BASE/energy-analysis/ranking?orgUnitId=$ROOT_ID&periodType=MONTHLY&period=2025-06&includeChildren=true" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Ranking entries: $(echo $RANKING | grep -o '"orgUnitName"' | wc -l)"

echo ""
echo "=== 4. PRODUCTION VALUES ==="
PROD=$(curl -s "$BASE/production-values?orgUnitId=$BJ_ID&periodType=MONTHLY&period=2025-06" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Production values: $(echo $PROD | head -c 200)"

echo ""
echo "=== 5. ENERGY TARGETS ==="
TARGETS=$(curl -s "$BASE/energy-targets?orgUnitId=$BJ_ID&periodType=YEARLY&period=2025" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Targets: $(echo $TARGETS | head -c 300)"

echo ""
echo "=== 6. ALERTS ==="
RULES=$(curl -s "$BASE/alert/rules?orgUnitId=$BJ_ID" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Alert rules: $(echo $RULES | head -c 200)"

RECORDS_A=$(curl -s "$BASE/alert/records?orgUnitId=$BJ_ID" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Alert records: $(echo $RECORDS_A | grep -o '"id"' | wc -l)"

echo ""
echo "=== 7. CARBON ==="
CO2=$(curl -s "$BASE/carbon/calculate?orgUnitId=$BJ_ID&periodType=MONTHLY&period=2025-06&includeChildren=true" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "CO2 calculation: $(echo $CO2 | head -c 300)"

echo ""
echo "=== 8. REPORTS ==="
MONTHLY=$(curl -s "$BASE/report/monthly?orgUnitId=$BJ_ID&period=2025-06" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Monthly report items: $(echo $MONTHLY | grep -o '"energyTypeName"' | wc -l)"

ANNUAL=$(curl -s "$BASE/report/annual?orgUnitId=$BJ_ID&period=2025" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Annual report items: $(echo $ANNUAL | grep -o '"energyTypeName"' | wc -l)"

echo ""
echo "=== 9. DATA SCOPE ISOLATION ==="
# Login as zhangsan (ENERGY_OFFICER, 北京工厂 scope)
ZSTOKEN=$(curl -s -X POST "$BASE/auth/login" -H "Content-Type: application/json" \
  -d '{"username":"zhangsan","password":"Test@2026!"}' | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
echo "Zhangsan token: ${ZSTOKEN:0:30}..."

# zhangsan should see his own org's records
ZS_RECORDS=$(curl -s "$BASE/energy-records?periodType=MONTHLY&period=2025-06" -H "Authorization: Bearer $ZSTOKEN")
echo "Zhangsan visible records (2025-06): $(echo $ZS_RECORDS | grep -o '"id"' | wc -l)"

# Login as wangwu (VIEWER, 集团本部 scope)
WWTOKEN=$(curl -s -X POST "$BASE/auth/login" -H "Content-Type: application/json" \
  -d '{"username":"wangwu","password":"Test@2026!"}' | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
echo "Wangwu token: ${WWTOKEN:0:30}..."

# wangwu should see HQ scope data
WW_RECORDS=$(curl -s "$BASE/energy-records?orgUnitId=$ROOT_ID&periodType=MONTHLY&period=2025-06" -H "Authorization: Bearer $WWTOKEN")
echo "Wangwu visible records (HQ, 2025-06): $(echo $WW_RECORDS | grep -o '"id"' | wc -l)"

echo ""
echo "=== 10. EQUIPMENT ==="
EQUIP=$(curl -s "$BASE/equipment?orgUnitId=$BJ_ID" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Equipment count: $(echo $EQUIP | grep -o '"id"' | wc -l)"

echo ""
echo "=== 11. INSTRUMENT STATUS ==="
INST=$(curl -s "$BASE/instrument/status?orgUnitId=$BJ_ID" -H "Authorization: Bearer $ADMIN_TOKEN")
echo "Instrument status entries: $(echo $INST | grep -o '"measurePointId"' | wc -l)"

echo ""
echo "✅ API 验证完成"
