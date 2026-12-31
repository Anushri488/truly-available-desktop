; Extra steps for the Windows uninstaller, included by electron-builder (see "nsis.include" in package.json).

!macro customUnInstall
  ; "Start with Windows" adds a Run entry named after the app ID. Remove it, so Windows does not try to
  ; start an app that is no longer installed. Electron updates also run the uninstaller, so only do this
  ; on a real uninstall, not during an update.
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.anushrimishra.trulyavailable"
  ${endIf}
!macroend
