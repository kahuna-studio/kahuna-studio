import { Component, AfterViewInit } from '@angular/core';
import { getClaviature } from 'claviature';
import {Card} from 'primeng/card'

@Component({
  selector: 'kh-virtual-keyboard',
  templateUrl: './virtual-keyboard.html',
  styleUrls: ['./virtual-keyboard.scss'],
  imports: [
    Card
  ]
})
export class KahunaKeyboardComponent implements AfterViewInit {
  
  public readonly whiteKeyColor = '#F2F2EF'
  public readonly whiteKeyColorHover = '#F2D700'
  public readonly blackKeyColor = '#39383D'
  public readonly blackKeyColorHover = '#CCA700'
  
  public svg: any
  public hoveredRects: { [key: number]: boolean } = {}
  
  public ngAfterViewInit(): void {
    this.renderKeyboard();
  }
  
  private renderKeyboard(): void {
    const options = {
      range: ['A0', 'C8'],
      palette: [this.blackKeyColor, this.whiteKeyColor],
      upperHeight: 50,
      lowerHeight: 30
    };
    
    this.svg = getClaviature({options})
  }
  onMouseOver(key: number) {
    this.hoveredRects[key] = true;
  }
  
  onMouseOut(key: number) {
    this.hoveredRects[key] = false;
  }
  
  onMouseDown(key: number) {
    console.log('Mouse down on rect', key);
    this.doSomething(key);
  }
  
  onMouseUp(key: number) {
    console.log('Mouse up on rect', key);
    this.doSomething(key);
  }
  
  doSomething(key: number) {
    // Your custom logic here
  }
  
  public getFill(key: number, defaultColor: string) {
    return defaultColor === this.whiteKeyColor
      ? this.hoveredRects[key] ? this.whiteKeyColorHover : this.whiteKeyColor
      : this.hoveredRects[key] ? this.blackKeyColorHover : this.blackKeyColor
  }
}
