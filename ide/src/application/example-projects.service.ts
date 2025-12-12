import {Observable} from 'rxjs'
import {Injectable} from '@angular/core'
import {map} from 'rxjs/operators'
import {ExampleProjectsLocationService} from '../infrastructure/example-projects-location.service'

@Injectable({
  providedIn: 'root',
})
export class ExampleProjectsService {

  public readonly exampleProjects$: Observable<ExampleProject[]>

  private readonly exampleProjects: ExampleProject[] = [
    {
      name: 'White Noise',
      path: 'white-noise'
    }
  ]

  constructor(private readonly exampleProjectsLocationService: ExampleProjectsLocationService) {

    this.exampleProjects$ = this.exampleProjectsLocationService.getExampleProjectsLocation()
      .pipe(map(exampleProjectsLocation =>
        this.exampleProjects
          .map(exampleProject => ({...exampleProject, path: exampleProjectsLocation + '/' + exampleProject.path}))))
  }
}

export interface ExampleProject {
  name: string
  path: string
}
