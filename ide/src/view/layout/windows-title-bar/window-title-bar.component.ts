import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { StyleClassModule } from 'primeng/styleclass';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { BaseComponent } from '../../base-component';
import { Window } from '@tauri-apps/api/window';
import {FormsModule} from '@angular/forms'

@Component({
  selector: 'kh-window-title-bar',
  standalone: true,
  imports: [RouterModule, CommonModule, StyleClassModule, SelectModule, ButtonModule, FormsModule],
  templateUrl: './window-title-bar.component.html',
  styleUrls: ['./window-title-bar.component.scss']
})
export class WindowTitleBar extends BaseComponent {

  protected async minimize() { await Window.getCurrent().minimize(); }
  protected async toggleMaximize() {
    const win = Window.getCurrent();
    (await win.isMaximized()) ? await win.unmaximize() : await win.maximize();
  }
  protected async close() { await Window.getCurrent().close(); }
}

