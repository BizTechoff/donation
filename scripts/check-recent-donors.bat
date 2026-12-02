@echo off
setlocal
cd /d %~dp0..

REM Read-only check: why a donor tops the mobile "recent donors" list (PRODUCTION). Nothing is changed.
npx tsx tools/run-sql.ts --prod docs/recent-donors-check.sql > docs\recent-donors-check-result.txt 2>&1
type docs\recent-donors-check-result.txt
endlocal
pause
