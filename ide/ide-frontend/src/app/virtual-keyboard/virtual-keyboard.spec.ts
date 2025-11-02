import { ComponentFixture, TestBed } from '@angular/core/testing';

import { KahunaKeyboard } from './virtual-keyboard';

describe('KahunaKeyboard', () => {
  let component: KahunaKeyboard;
  let fixture: ComponentFixture<KahunaKeyboard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KahunaKeyboard]
    })
    .compileComponents();

    fixture = TestBed.createComponent(KahunaKeyboard);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
