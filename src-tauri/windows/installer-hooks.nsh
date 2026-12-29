; Tauri always names the uninstaller uninstall.exe. These hooks give it the name of the Studio.
!define KAHUNA_UNINSTALLER "kahuna-studio-uninstall.exe"

!macro NSIS_HOOK_POSTINSTALL
  ; an update finds the uninstaller of the previous installation, which Rename does not overwrite
  Delete "$INSTDIR\${KAHUNA_UNINSTALLER}"
  Rename "$INSTDIR\uninstall.exe" "$INSTDIR\${KAHUNA_UNINSTALLER}"
  WriteRegStr SHCTX "${UNINSTKEY}" "UninstallString" "$\"$INSTDIR\${KAHUNA_UNINSTALLER}$\""
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  Delete "$INSTDIR\${KAHUNA_UNINSTALLER}"
  RMDir "$INSTDIR"
!macroend
