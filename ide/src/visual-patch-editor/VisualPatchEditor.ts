import {PatchCodeParserFactory} from '../domain/code/parser/PatchCodeParserFactory'
import {VisualPatchRenderer} from './renderer/VisualPatchRenderer'
import {Patch} from '../domain/code/patch'

export class VisualPatchEditor {

  private readonly parser = new PatchCodeParserFactory().create()
  private readonly renderer: VisualPatchRenderer
  private patch!: Patch

  constructor(host: HTMLElement) {
    this.renderer = new VisualPatchRenderer(host)
  }

  public loadPatch(code: string) {

    this.patch = this.parser.parse(code)
    this.renderer.render(this.patch)
  }

  public destroy() {
    this.renderer.destroy()
  }
}
