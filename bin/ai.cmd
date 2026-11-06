@echo off
rem The `ai` command on Windows, for every shell: needs no PowerShell profile or script policy. The installer puts bin\ on PATH.
node "%~dp0..\engine\ai.mjs" %*
