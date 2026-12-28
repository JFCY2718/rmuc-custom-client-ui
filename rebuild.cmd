@echo off
setlocal
cd /d "%~dp0"
if not exist "src-tauri\tauri.conf.json" goto :failed
where npm.cmd >nul 2>nul
if errorlevel 1 goto :failed
where cargo.exe >nul 2>nul
if errorlevel 1 goto :failed
if not defined CARGO_TARGET_DIR set "CARGO_TARGET_DIR=%CD%\src-tauri\target"
if not exist "node_modules\@tauri-apps\cli" (
    call npm.cmd ci
    if errorlevel 1 goto :failed
)
call npm.cmd run tauri:build -- --no-bundle
if errorlevel 1 goto :failed
copy /y "%CARGO_TARGET_DIR%\release\rmuc-custom-client-ui.exe" "%CD%\RMUC_CustomClient_2027.exe" >nul
if errorlevel 1 goto :failed
echo Ready: %CD%\RMUC_CustomClient_2027.exe
exit /b 0

:failed
echo Build failed. Close the running client, check Node.js / Rust / C++ tools, then retry.
pause
exit /b 1
