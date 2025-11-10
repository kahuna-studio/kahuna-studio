import {Component} from '@angular/core';
import {RouterModule} from '@angular/router';
import {CommonModule} from '@angular/common';
import {StyleClassModule} from 'primeng/styleclass';
import {LayoutService} from '../layout.service';
import {Menubar} from 'primeng/menubar'
import {Ripple} from 'primeng/ripple'
import {FileId} from '../../../domain/file/File'

@Component({
  selector: 'kh-topbar',
  standalone: true,
  imports: [RouterModule, CommonModule, StyleClassModule, Menubar, Ripple],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss'
})
export class TopbarComponent {
  
  public hoveredTab: FileId | null = null
  public hoveredCloseIcon: FileId | null = null
  
  public items = [
    {
      id: '456',
      label: 'SineOsc',
      type: 'module',
      routerLink: '/module/456'
    },
    {
      id: '345',
      label: 'MySimpleSynth',
      type: 'patch',
      routerLink: '/patch/345'
    },
    {
      id: '567',
      label: 'AdsrEnvelope',
      type: 'module',
      routerLink: '/module/567'
    }
  ]
  
  constructor(public layoutService: LayoutService) {
  }
}
