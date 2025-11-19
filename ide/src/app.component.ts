import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { invoke } from '@tauri-apps/api/core';
import { BehaviorSubject, from } from 'rxjs';
import { map } from 'rxjs/operators';

import { ApplicationContext } from './application/ApplicationContext';
import { LayoutComponent } from './view/layout/layout.component';
import { Notfound } from './view/pages/notfound/notfound';

type LoadState = 'loading' | 'valid' | 'notfound';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    LayoutComponent,
    Notfound
  ],
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit {

  loadState$ = new BehaviorSubject<LoadState>('loading');

  constructor(private applicationContext: ApplicationContext) {}

  ngOnInit() {
    from(invoke<string | null>('select_directory', {}))
      .pipe(
        map(path => {
          if (path) {
            this.applicationContext.setInstrumentPath(path);
            return 'valid' as LoadState;
          } else {
            return 'notfound' as LoadState;
          }
        })
      )
      .subscribe(this.loadState$);
  }
}
