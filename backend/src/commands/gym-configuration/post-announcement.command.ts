import { ICommand } from '@nestjs/cqrs';

export class PostAnnouncementCommand implements ICommand {
  constructor(
    readonly userId: string,
    readonly gymId: string,
    readonly message: string,
  ) {}
}
