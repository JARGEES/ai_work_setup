@echo off
rem One step to set up or repair this PC: run it, or double-click it. Bypasses the script policy for the installer only.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0bootstrap\install.ps1"
