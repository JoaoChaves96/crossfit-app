import { ICommand } from '@nestjs/cqrs';

export class CancelFollowingSeriesCommand implements ICommand {
  constructor(
    readonly gymId: string,
    readonly classId: string,
  ) {}
}
