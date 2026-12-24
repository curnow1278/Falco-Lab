@echo off
title Falco Lab - glossary runner
echo Listening for private glossary questions. Close this window to stop.
node "%~dp0glossary\runner.mjs"
if errorlevel 1 pause
