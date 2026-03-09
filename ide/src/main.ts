import { bootstrapApplication } from '@angular/platform-browser'
import { appConfig } from './app.config'
import { AppComponent } from './app.component'
import * as monaco from 'monaco-editor'

monaco.editor.defineTheme('kahuna', {
  base: 'vs-dark',
  inherit: true,
  rules: [
  ],
  colors: {
    "editor.background": "#00000000",
    "minimap.background": "#00000000",
  }
})

bootstrapApplication(AppComponent, appConfig).catch((err) => console.error(err))
