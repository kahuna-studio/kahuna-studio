import {Component, Renderer2, ViewChild} from '@angular/core';
import {CommonModule} from '@angular/common';
import {Observable, Subscription} from 'rxjs';
import {TopbarComponent} from './topbar/topbar.component';
import {OverlayComponent} from './overlay/overlay.component';
import {LayoutService} from './layout.service';
import {InstrumentWorkspace} from '../../application/InstrumentWorkspace'
import {FileType} from '../../domain/file/File'
import {VisualPatchEditorComponent} from '../editor/visual-patch-editor/visual-patch-editor.component'
import {ModuleEditor} from '../editor/module-editor/module-editor.component'

@Component({
  selector: 'kh-layout',
  standalone: true,
  imports: [CommonModule, OverlayComponent, TopbarComponent, VisualPatchEditorComponent, ModuleEditor],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss'
})
export class LayoutComponent {

  //breadcrumbHome = {icon: 'pi pi-home', to: '/'};
  //breadcrumbItems = [{label: 'Computer'}, {label: 'Notebook'}, {label: 'Accessories'}, {label: 'Backpacks'}, {label: 'Item'}];

  overlayMenuOpenSubscription: Subscription;

  menuOutsideClickListener: any;

  @ViewChild(OverlayComponent) appSidebar!: OverlayComponent;

  @ViewChild(TopbarComponent) appTopBar!: TopbarComponent;

  public currentFileType$: Observable<FileType | null>
  public FileType = FileType

  constructor(
    public readonly layoutService: LayoutService,
    public readonly instrumentWorkspace: InstrumentWorkspace,
    public readonly renderer: Renderer2) {

    this.currentFileType$ = instrumentWorkspace.currentFileType$

    this.overlayMenuOpenSubscription = this.layoutService.overlayOpen$.subscribe(() => {
      if (!this.menuOutsideClickListener) {
        this.menuOutsideClickListener = this.renderer.listen('document', 'click', (event) => {
          if (this.isOutsideClicked(event)) {
            this.hideMenu();
          }
        });
      }

      if (this.layoutService.layoutState().staticMenuMobileActive) {
        this.blockBodyScroll();
      }
    });
  }

  isOutsideClicked(event: MouseEvent) {
    const sidebarEl = document.querySelector('.layout-sidebar');
    const topbarEl = document.querySelector('.layout-menu-button');
    const eventTarget = event.target as Node;

    return !(sidebarEl?.isSameNode(eventTarget) || sidebarEl?.contains(eventTarget) || topbarEl?.isSameNode(eventTarget) || topbarEl?.contains(eventTarget));
  }

  hideMenu() {
    this.layoutService.layoutState.update((prev) => ({
      ...prev,
      overlayMenuActive: false,
      staticMenuMobileActive: false,
      menuHoverActive: false
    }));
    if (this.menuOutsideClickListener) {
      this.menuOutsideClickListener();
      this.menuOutsideClickListener = null;
    }
    this.unblockBodyScroll();
  }

  blockBodyScroll(): void {
    if (document.body.classList) {
      document.body.classList.add('blocked-scroll');
    } else {
      document.body.className += ' blocked-scroll';
    }
  }

  unblockBodyScroll(): void {
    if (document.body.classList) {
      document.body.classList.remove('blocked-scroll');
    } else {
      document.body.className = document.body.className.replace(new RegExp('(^|\\b)' + 'blocked-scroll'.split(' ').join('|') + '(\\b|$)', 'gi'), ' ');
    }
  }

  get containerClass() {
    return {
      'layout-overlay': this.layoutService.layoutConfig().menuMode === 'overlay',
      'layout-static': this.layoutService.layoutConfig().menuMode === 'static',
      'layout-static-inactive': this.layoutService.layoutState().staticMenuDesktopInactive && this.layoutService.layoutConfig().menuMode === 'static',
      'layout-overlay-active': this.layoutService.layoutState().overlayMenuActive,
      'layout-mobile-active': this.layoutService.layoutState().staticMenuMobileActive
    };
  }

  ngOnDestroy() {
    if (this.overlayMenuOpenSubscription) {
      this.overlayMenuOpenSubscription.unsubscribe();
    }

    if (this.menuOutsideClickListener) {
      this.menuOutsideClickListener();
    }
  }

  toggleDarkMode() {
    this.layoutService.layoutConfig.update((state) => ({...state, darkTheme: !state.darkTheme}));
  }
}
