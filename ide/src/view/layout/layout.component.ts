import {Component} from '@angular/core'
import {CommonModule} from '@angular/common'
import {TopbarComponent} from './topbar/topbar.component'
import {OverlayComponent} from './overlay/overlay.component'
import {EditorAreaComponent} from './editor-area/editor-area.component'
import {LayoutService} from './layout.service'

@Component({
  selector: 'kh-layout',
  standalone: true,
  imports: [CommonModule, OverlayComponent, TopbarComponent, EditorAreaComponent],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss'
})
export class LayoutComponent {

  public constructor(
    protected readonly layoutService: LayoutService) {

    layoutService.openOverlay()
  }
}
