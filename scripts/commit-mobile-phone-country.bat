@echo off
setlocal
cd /d %~dp0..

REM 1) Mobile new donor phone country (+ version 2026.12.02)  2) Donor levels catalog  3) Maps (en + my location)  4) Docs. Nothing is pushed.
REM Then: the 02.12 proposal + the read-only recent-donors check. Nothing is pushed.
powershell -NoProfile -Command "$f='src\app\app-version.ts'; $t=[IO.File]::ReadAllText($f) -replace '2026\.11\.29\.06''','2026.12.02'''; [IO.File]::WriteAllText($f,$t,(New-Object Text.UTF8Encoding $false))"
call npm run build
if errorlevel 1 goto fail
git add -- src\shared\utils\phone-format.ts src\app\mobile\quick-donation\steps\donor-new-step\donor-new-step.component.ts src\app\mobile\quick-donation\steps\donor-new-step\donor-new-step.component.html src\app\app-version.ts scripts\msg-mobile-phone-country.txt scripts\commit-mobile-phone-country.bat
git commit -F scripts\msg-mobile-phone-country.txt
if errorlevel 1 goto fail
git add -- src\shared\entity\donor-level-type.ts src\shared\entity\index.ts src\shared\entity\donor.ts src\server\donor-levels.ts src\server\api.ts src\app\services\donor-level.service.ts src\app\services\catalog.service.ts src\app\services\reminder-type.service.ts src\server\system-catalog.ts src\server\reminder-types.ts src\app\routes\modals\reminder-details-modal\reminder-details-modal.component.ts src\app\routes\modals\reminder-details-modal\reminder-details-modal.component.html src\app\routes\modals\reminder-details-modal\reminder-details-modal.component.scss src\app\services\global-filter.service.ts src\app\components\global-filters\global-filters.component.ts src\app\components\catalog-select\catalog-select.component.ts src\app\components\catalog-select\catalog-select.component.html src\app\components\catalog-select\catalog-select.component.scss src\app\components\catalog-selection-modal\catalog-selection-modal.component.ts src\app\components\catalog-selection-modal\catalog-selection-modal.component.html src\app\components\catalog-name-edit\catalog-name-edit.component.scss src\app\app.module.ts src\app\routes\modals\donor-details-modal\donor-details-modal.component.ts src\app\routes\modals\donor-details-modal\donor-details-modal.component.html scripts\msg-donor-levels-catalog.txt
git commit -F scripts\msg-donor-levels-catalog.txt
if errorlevel 1 goto fail
git add -- src\app\services\geo.service.ts src\app\mobile\route-planner\route-planner.component.ts src\app\mobile\route-planner\route-planner.component.html src\app\mobile\route-planner\route-planner.component.scss scripts\msg-maps-english-my-location.txt
git commit -F scripts\msg-maps-english-my-location.txt
if errorlevel 1 goto fail
git add -- .gitignore docs\proposal-additions-2026-12-02.html docs\work-plan-2026-12-02.html docs\recent-donors-check.sql scripts\check-recent-donors.bat scripts\msg-docs-proposal-12-02.txt
git commit -F scripts\msg-docs-proposal-12-02.txt
if errorlevel 1 goto fail
echo.
echo DONE - 4 commits created. Nothing pushed.
git log --oneline -4
goto end

:fail
echo.
echo FAILED - check the output above.

:end
endlocal
