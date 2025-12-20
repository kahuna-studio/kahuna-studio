import {Component, ElementRef, ViewChild} from '@angular/core'
import {FileTree} from './file-tree/file-tree.component'
import {Card} from 'primeng/card'
import {FormsModule, ReactiveFormsModule} from '@angular/forms'
import {InputText} from 'primeng/inputtext'

import {SelectButtonModule} from 'primeng/selectbutton'
import {ApplicationContext} from '../../../application/application-context'
import {ScrollPanel} from 'primeng/scrollpanel'
import {LayoutService} from '../layout.service'
import {delay, filter, takeUntil} from 'rxjs'
import {BaseComponent} from '../../base-component'

@Component({
  selector: 'kh-overlay',
  standalone: true,
  imports: [FileTree, Card, InputText, ReactiveFormsModule, SelectButtonModule, FormsModule, ScrollPanel],
  templateUrl: './overlay.component.html',
  styleUrl: 'overlay.component.scss'
})
export class OverlayComponent extends BaseComponent {

  @ViewChild('searchInput')
  protected searchInput!: ElementRef<HTMLInputElement>

  public constructor(
    private readonly applicationContext: ApplicationContext,
    private readonly layoutService: LayoutService) {
    super()

    this.layoutService.isOverlayOpen$
      .pipe(
        takeUntil(this.onDestroy$),
        filter(isOverlayOpen => isOverlayOpen),
        delay(5))
      .subscribe(_ => {
        this.emptyAndFocusSearch()
      })
  }

  private emptyAndFocusSearch() {
    if (this.searchInput?.nativeElement) {
      this.searchInput.nativeElement.value = ''
      this.searchInput.nativeElement.focus()
    }
  }

  public closeProject() {
    this.applicationContext.unLoadProject().subscribe()
  }
}
