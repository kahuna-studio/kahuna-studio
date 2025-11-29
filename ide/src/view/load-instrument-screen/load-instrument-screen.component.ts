import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { invoke } from '@tauri-apps/api/core';
import { ButtonModule } from 'primeng/button';
import {from} from 'rxjs'
import {map} from 'rxjs/operators'
import {ApplicationContext} from '../../application/ApplicationContext'

@Component({
  selector: 'kh-load-instrument-screen',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  template: `
    <div
      class="flex items-center justify-center bg-cover bg-center"
      style="background-image: url('/load-instrument-screen-background.jpg'); height: 100vh;">
      <div
        class="flex flex-col items-center gap-4 w-full max-w-2xl px-10 py-6 backdrop-blur-2xl bg-blue-800/60 border border-white/30 rounded-2xl">
        <!-- Logo & Title -->
        <div class="flex flex-col items-center gap-3 py-6">
          <svg xmlns="http://www.w3.org/2000/svg" class="h-14 w-14" viewBox="0 0 33 32" fill="none">
            <path
              fill-rule="evenodd"
              clip-rule="evenodd"
              d="M7.09219 2.87829C5.94766 3.67858 4.9127 4.62478 4.01426 5.68992C7.6857 5.34906 12.3501 5.90564 17.7655 8.61335C23.5484 11.5047 28.205 11.6025 31.4458 10.9773C31.1517 10.087 30.7815 9.23135 30.343 8.41791C26.6332 8.80919 21.8772 8.29127 16.3345 5.51998C12.8148 3.76014 9.71221 3.03521 7.09219 2.87829ZM28.1759 5.33332C25.2462 2.06 20.9887 0 16.25 0C14.8584 0 13.5081 0.177686 12.2209 0.511584C13.9643 0.987269 15.8163 1.68319 17.7655 2.65781C21.8236 4.68682 25.3271 5.34013 28.1759 5.33332ZM32.1387 14.1025C28.2235 14.8756 22.817 14.7168 16.3345 11.4755C10.274 8.44527 5.45035 8.48343 2.19712 9.20639C2.0292 9.24367 1.86523 9.28287 1.70522 9.32367C1.2793 10.25 0.939308 11.2241 0.695362 12.2356C0.955909 12.166 1.22514 12.0998 1.50293 12.0381C5.44966 11.161 11.0261 11.1991 17.7655 14.5689C23.8261 17.5991 28.6497 17.561 31.9029 16.838C32.0144 16.8133 32.1242 16.7877 32.2322 16.7613C32.2441 16.509 32.25 16.2552 32.25 16C32.25 15.358 32.2122 14.7248 32.1387 14.1025ZM31.7098 20.1378C27.8326 20.8157 22.5836 20.5555 16.3345 17.431C10.274 14.4008 5.45035 14.439 2.19712 15.1619C1.475 15.3223 0.825392 15.5178 0.252344 15.7241C0.250782 15.8158 0.25 15.9078 0.25 16C0.25 24.8366 7.41344 32 16.25 32C23.6557 32 29.8862 26.9687 31.7098 20.1378Z"
              class="fill-white"
            />
          </svg>
          <div class="text-3xl font-medium text-white text-center">Kahuna Studio</div>
        </div>

        <div class="flex flex-col gap-3 w-full">
          <button
            class="w-full h-20 py-3 px-10 text-left text-lg text-white bg-white/10 border border-white/20 rounded-md backdrop-blur hover:bg-white/30 transition-transform duration-200 cursor-pointer"
            style="text-shadow: 0 0 30px rgba(1,1,0,1);">
            New Instrument &hellip;
          </button>

          <button
            class="w-full h-20 py-3 px-10 text-left text-lg text-white bg-white/10 border border-white/20 rounded-md backdrop-blur hover:bg-white/30 transition-transform duration-200 cursor-pointer"
            style="text-shadow: 0 0 30px rgba(1,1,0,1);"
            (click)="onLoadInstrumentClicked()">
            Load Instrument &hellip;
          </button>

          @for (instrument of recentInstruments; track $index) {
            <ng-container>
              <button
                class="w-full h-20 py-3 px-10 text-left align-middle text-white bg-white/10 border border-white/20 rounded-md backdrop-blur hover:bg-white/30 transition-transform duration-200 cursor-pointer flex flex-col">
                <span class="text-lg"
                      style="padding-top: 4px; text-shadow: 0 0 30px rgba(1,1,0,1);">{{ instrument.name }}</span>
                <span class="text-white/80" style="text-shadow: 0 0 30px rgba(1,1,0,1);">{{ instrument.path }}</span>
              </button>
            </ng-container>
          }

          <button
            class="w-full h-20 py-3 px-10 text-left text-lg text-white bg-white/10 border border-white/20 rounded-md backdrop-blur hover:bg-white/30 transition-transform duration-200 cursor-pointer"
            style="text-shadow: 0 0 30px rgba(1,1,0,1);">
            Load Example
          </button>
        </div>
      </div>
    </div>
  `,
})
export class LoadInstrumentScreenComponent {

  recentInstruments = [
    { name: 'Piano Project', path: '/Users/user/Projects/piano' },
    { name: 'Synth Experiment', path: '/Users/user/Projects/synth' },
    { name: 'Guitar Jam', path: '/Users/user/Projects/guitar' },
  ]

  constructor(private readonly applicationContext: ApplicationContext) {
  }

  public onLoadInstrumentClicked() {

    from(invoke<string | null>('select_directory', {}))
      .pipe(map(path => {
          if (path) {
            this.applicationContext.setInstrumentPath(path)
          }
        }))
      .subscribe()
  }
}
