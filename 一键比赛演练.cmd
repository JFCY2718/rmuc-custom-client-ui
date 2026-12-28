@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
if errorlevel 1 exit /b 1
set "NODE_OPTIONS="
set "NODE_PATH="
set "RUNTIME=.\training\runtime\node.exe"
set "LAUNCHER=.\start-training.mjs"
if exist "%LAUNCHER%" goto ready
set "RUNTIME=.\.tmp\portable-training\runtime\node.exe"
set "LAUNCHER=.\scripts\release\start-training.mjs"
:ready
if not exist "%RUNTIME%" goto missing
if not exist "%LAUNCHER%" goto missing
"%RUNTIME%" "%LAUNCHER%" --rehearsal
set "STATUS=%ERRORLEVEL%"
if not "%STATUS%"=="0" pause
exit /b %STATUS%
:missing
echo Missing offline runtime. Extract the complete portable kit or build the training package.
pause
exit /b 1
