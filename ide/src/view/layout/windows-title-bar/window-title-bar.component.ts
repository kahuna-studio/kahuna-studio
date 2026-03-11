import {Component} from '@angular/core'
import {RouterModule} from '@angular/router'
import {CommonModule} from '@angular/common'
import {StyleClassModule} from 'primeng/styleclass'
import {BaseComponent} from '../../base-component'

import {Window} from '@tauri-apps/api/window'

@Component({
  selector: 'kh-window-title-bar',
  standalone: true,
  imports: [RouterModule, CommonModule, StyleClassModule],
  templateUrl: './window-title-bar.component.html',
  styleUrl: './window-title-bar.component.scss'
})
export class WindowTitleBar extends BaseComponent {


  protected async minimize() {
    await Window.getCurrent().minimize()
  }

  protected async toggleMaximize() {
    const isMaximized = await Window.getCurrent().isMaximized()
    if (isMaximized) {
      await Window.getCurrent().unmaximize()
    } else {
      await Window.getCurrent().maximize()
    }
  }

  protected async close() {
    await Window.getCurrent().close()
  }
}

